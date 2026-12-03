from django.http import HttpResponse
from django.utils.translation import gettext as _
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.api.permissions import AdminPortalPermission, IsEmployer
from apps.employers.services import get_or_create_recruiter
from common.api.throttling import with_account_write_cap
from common.files.xlsx_report import Column, Sheet, build_report_xlsx, exported_at_text

from ..serializers.table_export import TableExportSerializer

XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'


def _exporter_name(user):
    return (user.full_name or '').strip() or user.email


class _TableExportView(APIView):
    """Dựng tệp Excel từ bảng đang hiện trên trang (nút "Excel" của mọi danh sách).

    Dữ liệu chính là những gì người dùng vừa tải qua API của trang đó; máy chủ chỉ
    định dạng và gắn nhận diện, không đọc thêm và không lưu.
    """

    throttle_classes = with_account_write_cap(ScopedRateThrottle)
    throttle_scope = 'table_export'

    def organization(self, request):
        raise NotImplementedError

    def post(self, request):
        serializer = TableExportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        meta = [(_('Đơn vị'), self.organization(request))]
        if data.get('scope'):
            meta.append((_('Phạm vi'), data['scope']))
        meta += [
            (_('Người xuất'), _exporter_name(request.user)),
            (_('Thời gian xuất'), exported_at_text()),
            (_('Số dòng'), f'{len(data["rows"]):,}'.replace(',', '.')),
        ]
        workbook = build_report_xlsx(
            [
                Sheet(
                    name=data['title'],
                    title=data['title'],
                    columns=[Column(column['label'], column['kind']) for column in data['columns']],
                    rows=data['rows'],
                    meta=meta,
                )
            ]
        )
        response = HttpResponse(workbook, content_type=XLSX_CONTENT_TYPE)
        response['Content-Disposition'] = 'attachment; filename="procv-export.xlsx"'
        return response


_SCHEMA = {
    'request': TableExportSerializer,
    'responses': {(200, XLSX_CONTENT_TYPE): OpenApiTypes.BINARY},
}


@extend_schema(
    summary='Xuất danh sách đang xem ra Excel (cổng NTD)', tags=['employer-dashboard'], **_SCHEMA
)
class EmployerTableExportView(_TableExportView):
    permission_classes = [IsEmployer]

    def organization(self, request):
        company = get_or_create_recruiter(request.user).company
        return company.display_name if company else _('Nhà tuyển dụng trên ProCV')


@extend_schema(
    summary='Xuất danh sách đang xem ra Excel (cổng quản trị)', tags=['admin-dashboard'], **_SCHEMA
)
class AdminTableExportView(_TableExportView):
    permission_classes = [AdminPortalPermission]

    def organization(self, request):
        return _('Ban quản trị ProCV')
