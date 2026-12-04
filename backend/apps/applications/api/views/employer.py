from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils.translation import gettext as _
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.api.permissions import IsEmployer
from apps.employers.services import ensure_recruiter_candidate_data_access, get_or_create_recruiter
from apps.matching.selectors import application_cv_profile, application_match_detail
from common.files.xlsx_report import DATETIME, Column, Sheet, build_report_xlsx, exported_at_text
from common.security.signals import emit_security_event
from common.vietnam_time import vietnam_today

from ...models import Application
from ...selectors import (
    application_cv_reader_queryset,
    employer_application_queryset,
    employer_application_status_counts,
    employer_applications_queryset,
    previous_submissions_queryset,
    recruiter_application_history_queryset,
)
from ...services import (
    InvalidApplicationStatusTransition,
    change_application_status,
    change_application_statuses,
    delete_recruiter_applications,
    undo_latest_status_change,
    undoable_status_history,
    update_application_assessment,
)
from ..serializers.employer import (
    ApplicationAssessmentSerializer,
    ApplicationBulkDeleteResultSerializer,
    ApplicationBulkDeleteSerializer,
    ApplicationBulkStatusResultSerializer,
    ApplicationBulkStatusSerializer,
    ApplicationDecisionResultSerializer,
    ApplicationSerializer,
    ApplicationStatusCountsSerializer,
    ApplicationStatusDecisionSerializer,
    PreviousSubmissionSerializer,
)
from ..serializers.history import ApplicationStatusHistorySerializer


@extend_schema(tags=['applications'], summary='Hồ sơ ứng tuyển vào các tin của NTD')
class EmployerApplicationListView(generics.ListAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsEmployer]

    def get_queryset(self):
        ensure_recruiter_candidate_data_access(self.request.user)
        return employer_applications_queryset(
            self.request.user,
            self.request.query_params.get('job'),
            ordering=self.request.query_params.get('ordering'),
            **_list_filters(self.request.query_params),
        )


def _list_filters(params):
    """Bộ lọc dùng chung của danh sách, bản đếm, xuất CSV và xóa hàng loạt."""
    keys = ('status', 'campaign', 'q', 'scope', 'candidate', 'interview', 'min_score')
    return {key: params.get(key) for key in keys}


@extend_schema(
    tags=['applications'],
    summary='Số hồ sơ theo trạng thái với cùng bộ lọc của danh sách',
    description='Bỏ qua `status`; `by_status.closed` gộp nhận việc, không phù hợp và đã rút.',
    responses={200: ApplicationStatusCountsSerializer},
)
class EmployerApplicationSummaryView(APIView):
    permission_classes = [IsEmployer]

    def get(self, request):
        ensure_recruiter_candidate_data_access(request.user)
        return Response(
            employer_application_status_counts(
                request.user, request.query_params.get('job'), **_list_filters(request.query_params)
            )
        )


# One request changes at most this many; each keeps its own undo window.
BULK_STATUS_LIMIT = 100


@extend_schema(
    tags=['applications'],
    summary='NTD chuyển trạng thái nhiều hồ sơ một lần',
    description=(
        f'Tối đa {BULK_STATUS_LIMIT} hồ sơ. Hồ sơ không thể chuyển sang trạng thái này '
        '(sai bước, tài khoản bị hạn chế) tính vào `skipped`.'
    ),
    request=ApplicationBulkStatusSerializer,
    responses={200: ApplicationBulkStatusResultSerializer},
)
class EmployerApplicationBulkStatusView(APIView):
    permission_classes = [IsEmployer]

    def post(self, request):
        ensure_recruiter_candidate_data_access(request.user)
        serializer = ApplicationBulkStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        public_ids = serializer.validated_data['public_ids'][:BULK_STATUS_LIMIT]
        applications = employer_application_queryset(request.user).filter(
            public_id__in=public_ids, is_current=True
        )
        changed, skipped = change_application_statuses(
            applications, changed_by=request.user, status=serializer.validated_data['status']
        )
        skipped += len(set(public_ids)) - changed - skipped
        return Response({'changed': changed, 'skipped': skipped})


XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
# Một tệp Excel có định dạng dựng trong bộ nhớ: giới hạn để request không kéo dài.
EXPORT_ROW_LIMIT = 5000


@extend_schema(
    tags=['applications'],
    summary='Xuất danh sách hồ sơ ứng tuyển ra Excel (theo bộ lọc đang chọn)',
    responses={(200, XLSX_CONTENT_TYPE): OpenApiTypes.BINARY},
)
class EmployerApplicationExportView(APIView):
    permission_classes = [IsEmployer]

    def get(self, request):
        ensure_recruiter_candidate_data_access(request.user)
        queryset = employer_applications_queryset(
            request.user,
            request.query_params.get('job'),
            ordering=request.query_params.get('ordering'),
            **_list_filters(request.query_params),
        )
        if public_ids := [value for value in request.query_params.getlist('ids') if value]:
            queryset = queryset.filter(public_id__in=public_ids)
        total = queryset.count()
        emit_security_event(
            'pii_access',
            request=request,
            user=request.user,
            metadata={'resource': 'applications_csv', 'count': total},
        )
        rows = [
            (
                application.candidate.full_name or application.candidate.email,
                application.candidate.email,
                application.job.title,
                application.submitted_cv_title,
                application.get_status_display(),
                application.applied_at,
            )
            for application in queryset.select_related('candidate', 'job')[:EXPORT_ROW_LIMIT]
        ]
        company = get_or_create_recruiter(request.user).company
        meta = [
            (_('Đơn vị'), company.display_name if company else _('Nhà tuyển dụng trên ProCV')),
            (
                _('Phạm vi'),
                _('Các hồ sơ được chọn') if public_ids else _('Theo bộ lọc và sắp xếp đang chọn'),
            ),
            (_('Người xuất'), (request.user.full_name or '').strip() or request.user.email),
            (_('Thời gian xuất'), exported_at_text()),
            (_('Số hồ sơ'), f'{len(rows):,}'.replace(',', '.')),
        ]
        title = _('Danh sách hồ sơ ứng tuyển')
        content = build_report_xlsx(
            [
                Sheet(
                    name=_('Hồ sơ ứng tuyển'),
                    title=title,
                    columns=[
                        Column(_('Ứng viên')),
                        Column('Email'),
                        Column(_('Tin tuyển dụng')),
                        Column(_('CV đã nộp')),
                        Column(_('Trạng thái')),
                        Column(_('Ngày ứng tuyển'), DATETIME),
                    ],
                    rows=rows,
                    meta=meta,
                    note=_(
                        'Chỉ xuất {limit} hồ sơ đầu tiên trong {total} hồ sơ khớp bộ lọc.'
                    ).format(limit=EXPORT_ROW_LIMIT, total=total)
                    if total > EXPORT_ROW_LIMIT
                    else '',
                )
            ]
        )
        filename = f'danh-sach-ho-so-{vietnam_today():%Y-%m-%d}.xlsx'
        response = HttpResponse(content, content_type=XLSX_CONTENT_TYPE)
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response


# One request deletes at most this many; the client repeats for the rest.
BULK_DELETE_LIMIT = 200


@extend_schema(
    tags=['applications'],
    summary='NTD xóa hẳn hồ sơ đã đóng; ứng viên vẫn giữ lịch sử ứng tuyển',
    description=(
        'Gửi `public_ids`, hoặc `all_closed` kèm các tham số lọc của danh sách. Chỉ xóa hồ sơ '
        'đã đóng và ứng viên đã biết kết quả; số còn lại tính vào `skipped`. Mỗi lần tối đa '
        f'{BULK_DELETE_LIMIT} hồ sơ. Không thể khôi phục.'
    ),
    request=ApplicationBulkDeleteSerializer,
    responses={200: ApplicationBulkDeleteResultSerializer},
)
class EmployerApplicationBulkDeleteView(APIView):
    permission_classes = [IsEmployer]

    def post(self, request):
        ensure_recruiter_candidate_data_access(request.user)
        serializer = ApplicationBulkDeleteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        public_ids = serializer.validated_data.get('public_ids')
        if serializer.validated_data['all_closed']:
            params = request.query_params
            queryset = employer_applications_queryset(
                request.user, params.get('job'), **_list_filters(params)
            ).filter(status__in=Application.TERMINAL_STATUSES)
            public_ids = list(queryset.values_list('public_id', flat=True)[:BULK_DELETE_LIMIT])
        deleted, skipped = delete_recruiter_applications(request.user, public_ids)
        return Response({'deleted': deleted, 'skipped': skipped})


def _recruiter_application(request, public_id):
    ensure_recruiter_candidate_data_access(request.user)
    return get_object_or_404(employer_application_queryset(request.user), public_id=public_id)


def _workspace_row(request, application):
    return ApplicationSerializer(
        employer_applications_queryset(request.user).get(pk=application.pk)
    ).data


@extend_schema(
    tags=['applications'],
    summary='Mức phù hợp do AI chấm cho một hồ sơ (chi tiết từng tiêu chí)',
    description=(
        '`status`: `ready` (có `result`), `pending` (đang phân tích), `failed`, '
        '`not_consented` (ứng viên không tham gia phân tích AI), hoặc null khi tính năng tắt. '
        'Kết quả chấm trên bản CV đã nộp; không có gợi ý sửa CV dành cho ứng viên.'
    ),
    responses={200: OpenApiTypes.OBJECT},
)
class EmployerApplicationAiMatchView(APIView):
    permission_classes = [IsEmployer]

    def get(self, request, public_id):
        return Response(application_match_detail(_recruiter_application(request, public_id)))


@extend_schema(
    tags=['applications'],
    summary='Hồ sơ trích xuất từ bản CV đã nộp (người đăng tin hoặc người phỏng vấn được mời)',
    description=(
        '`status`: `ready` (có `profile`), `pending`, `failed`, hoặc `not_consented` khi ứng viên '
        'không tham gia phân tích AI. `profile` gồm chức danh, kinh nghiệm, học vấn, cấp bậc, '
        'ngoại ngữ, kỹ năng theo nhóm và nội dung từng mục của CV (`sections`).'
    ),
    responses={200: OpenApiTypes.OBJECT},
)
class EmployerApplicationCvProfileView(APIView):
    permission_classes = [IsEmployer]

    def get(self, request, public_id):
        ensure_recruiter_candidate_data_access(request.user)
        application = get_object_or_404(
            application_cv_reader_queryset(request.user), public_id=public_id
        )
        return Response(application_cv_profile(application))


@extend_schema(
    tags=['applications'],
    summary='NTD cập nhật ghi chú và đánh giá nội bộ (không đổi trạng thái)',
    request=ApplicationAssessmentSerializer,
    responses={200: ApplicationSerializer},
)
class EmployerApplicationAssessmentView(APIView):
    permission_classes = [IsEmployer]

    @extend_schema(
        summary='Một hồ sơ ứng tuyển ở dạng dòng của danh sách',
        description='Cho drawer hồ sơ mở ngoài trang danh sách (ProCV Connect). Không ghi nhận đã xem.',
        request=None,
        responses={200: ApplicationSerializer},
    )
    def get(self, request, public_id):
        return Response(_workspace_row(request, _recruiter_application(request, public_id)))

    def patch(self, request, public_id):
        application = _recruiter_application(request, public_id)
        serializer = ApplicationAssessmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        update_application_assessment(
            application, changed_by=request.user, **serializer.validated_data
        )
        return Response(_workspace_row(request, application))


@extend_schema(
    tags=['applications'],
    summary='NTD ra quyết định cho hồ sơ; ứng viên được báo sau thời gian chờ hoàn tác',
    request=ApplicationStatusDecisionSerializer,
    responses={200: ApplicationDecisionResultSerializer},
)
class EmployerApplicationDecisionView(APIView):
    permission_classes = [IsEmployer]

    def post(self, request, public_id):
        application = _recruiter_application(request, public_id)
        serializer = ApplicationStatusDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            application, notice = change_application_status(
                application,
                changed_by=request.user,
                status=serializer.validated_data['status'],
            )
        except InvalidApplicationStatusTransition as error:
            raise ValidationError({'status': str(error)}) from error
        return Response(
            {
                'application': _workspace_row(request, application),
                'candidate_notice_at': notice.deliver_after,
            }
        )


@extend_schema(
    tags=['applications'],
    summary='NTD hoàn tác quyết định gần nhất khi ứng viên chưa nhận thông báo',
    request=None,
    responses={
        200: ApplicationSerializer,
        409: OpenApiResponse(description='STATUS_UNDO_UNAVAILABLE'),
    },
)
class EmployerApplicationDecisionUndoView(APIView):
    permission_classes = [IsEmployer]

    def post(self, request, public_id):
        application = _recruiter_application(request, public_id)
        application = undo_latest_status_change(application, changed_by=request.user)
        return Response(_workspace_row(request, application))


@extend_schema(tags=['applications'], summary='Các lần nộp trước của ứng viên vào cùng tin')
class EmployerApplicationSubmissionsView(generics.ListAPIView):
    """Earlier submissions of the same candidate to the same job, read-only."""

    permission_classes = [IsEmployer]
    serializer_class = PreviousSubmissionSerializer
    pagination_class = None

    def get_queryset(self):
        return previous_submissions_queryset(
            _recruiter_application(self.request, self.kwargs['public_id'])
        )


@extend_schema(tags=['applications'], summary='Lịch sử trạng thái của hồ sơ')
class EmployerApplicationHistoryView(generics.ListAPIView):
    permission_classes = [IsEmployer]
    serializer_class = ApplicationStatusHistorySerializer

    def get_queryset(self):
        self.application = _recruiter_application(self.request, self.kwargs['public_id'])
        return recruiter_application_history_queryset(self.application)

    def get_serializer_context(self):
        context = super().get_serializer_context()
        application = getattr(self, 'application', None)
        if application is not None:
            undoable = undoable_status_history(application, user=self.request.user)
            context['undoable_history_id'] = undoable.pk if undoable else None
        return context
