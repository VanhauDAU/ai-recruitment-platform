"""Xuất báo cáo tổng hợp các vòng phỏng vấn và đánh giá của ứng viên (Excel & PDF)."""

from django.db import transaction
from django.http import HttpResponse
from django.utils.translation import get_language
from django.utils.translation import gettext as _
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.api.permissions import IsEmployer
from apps.employers.services import ensure_recruiter_candidate_data_access, get_or_create_recruiter
from common.api.params import parse_bool
from common.api.throttling import WriteScopedRateThrottle, with_default_throttles
from common.security.signals import emit_security_event

from ...selectors import (
    employer_applications_queryset,
    filter_applications_by_date_range,
    filter_applications_with_interview_or_review,
)
from ...services import (
    INTERVIEW_REPORT_LIMIT,
    build_interview_report_xlsx,
    interview_report_pdf_job,
    prepare_interview_report,
    report_filename_stem,
    request_interview_report_pdf,
)
from ...tasks import render_interview_report_pdf
from ..serializers.interview_report import (
    InterviewReportExportSerializer,
    InterviewReportPreviewSerializer,
)

XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
PDF_CONTENT_TYPE = 'application/pdf'


def _resolve_applications(request):
    """Đọc tham số lọc, áp quyền truy cập dữ liệu ứng viên và trả ``(applications, total, params)``."""
    ensure_recruiter_candidate_data_access(request.user)
    serializer = InterviewReportExportSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    params = dict(serializer.validated_data)
    public_ids = [value.strip() for value in params.get('public_ids') or [] if value.strip()]

    queryset = employer_applications_queryset(
        request.user,
        params.get('job') or None,
        ordering=params.get('ordering') or 'newest',
        status=params.get('status') or None,
        campaign=params.get('campaign') or None,
        q=params.get('q') or None,
        scope=params.get('scope') or None,
        candidate=params.get('candidate') or None,
        interview=params.get('interview') or None,
        min_score=params.get('min_score') or None,
    )
    if public_ids:
        queryset = queryset.filter(public_id__in=public_ids)
    else:
        queryset = filter_applications_by_date_range(
            queryset,
            date_from=params.get('date_from'),
            date_to=params.get('date_to'),
            date_field=params.get('date_field') or 'interview',
        )
        if params.get('only_with_activity'):
            queryset = filter_applications_with_interview_or_review(queryset)

    total = queryset.count()
    applications = list(
        queryset.select_related('candidate', 'job', 'job__campaign')[:INTERVIEW_REPORT_LIMIT]
    )
    return applications, total, params, public_ids


def _format_date_range(date_from, date_to):
    if date_from and date_to:
        if date_from == date_to:
            return f'{date_from:%d/%m/%Y}'
        return f'{date_from:%d/%m/%Y} – {date_to:%d/%m/%Y}'
    if date_from:
        return _('Từ %(date)s') % {'date': f'{date_from:%d/%m/%Y}'}
    if date_to:
        return _('Đến %(date)s') % {'date': f'{date_to:%d/%m/%Y}'}
    return ''


def _scope_label(applications, public_ids, params):
    if len(public_ids) == 1 and applications:
        return str(_('Một hồ sơ ứng viên'))
    if public_ids:
        return str(_('%(count)s hồ sơ được chọn') % {'count': len(applications)})
    parts = []
    if params.get('campaign') and applications and getattr(applications[0].job, 'campaign', None):
        parts.append(str(_('Chiến dịch: %(name)s') % {'name': applications[0].job.campaign.name}))
    if params.get('job') and applications:
        parts.append(str(_('Tin: %(title)s') % {'title': applications[0].job.title}))
    period = _format_date_range(params.get('date_from'), params.get('date_to'))
    if period:
        label = (
            _('Ngày nộp: %(period)s')
            if params.get('date_field') == 'applied'
            else _('Ngày phỏng vấn: %(period)s')
        )
        parts.append(str(label % {'period': period}))
    if params.get('only_with_activity'):
        parts.append(str(_('Chỉ hồ sơ có phỏng vấn / đánh giá')))
    return ' · '.join(parts) if parts else str(_('Theo bộ lọc đang chọn'))


def _build_document(request, *, resource):
    applications, total, params, public_ids = _resolve_applications(request)
    if not applications:
        raise ValidationError(
            {'detail': _('Không có hồ sơ nào phù hợp để xuất báo cáo phỏng vấn.')}
        )
    emit_security_event(
        'pii_access',
        request=request,
        user=request.user,
        metadata={'resource': resource, 'count': len(applications)},
    )
    company = get_or_create_recruiter(request.user).company
    company_name = company.display_name if company else str(_('Nhà tuyển dụng trên ProCV'))
    document = prepare_interview_report(
        applications,
        exporter=request.user,
        company_name=company_name,
        scope_label=_scope_label(applications, public_ids, params),
        include_private_notes=params.get('include_private_notes', True),
        include_cancelled_rounds=params.get('include_cancelled_rounds', True),
        total_matched=total,
    )
    return document, report_filename_stem(applications)


@extend_schema(
    tags=['applications'],
    summary='Xem trước số lượng ứng viên, vòng phỏng vấn và phiếu đánh giá sẽ xuất báo cáo',
    request=InterviewReportExportSerializer,
    responses={200: InterviewReportPreviewSerializer},
)
class EmployerInterviewReportPreviewView(APIView):
    permission_classes = [IsEmployer]

    def post(self, request):
        applications, total, params, _public_ids = _resolve_applications(request)
        document = prepare_interview_report(
            applications,
            exporter=request.user,
            include_private_notes=params.get('include_private_notes', True),
            include_cancelled_rounds=params.get('include_cancelled_rounds', True),
            total_matched=total,
        )
        totals = document['totals']
        return Response(
            {
                'applications_count': totals['applications'],
                'total_matched': total,
                'interviews_count': totals['rounds'],
                'reviews_count': totals['reviews'],
                'truncated': total > INTERVIEW_REPORT_LIMIT,
                'limit': INTERVIEW_REPORT_LIMIT,
            }
        )


@extend_schema(
    tags=['applications'],
    summary='Xuất báo cáo tổng hợp phỏng vấn & đánh giá ứng viên ra Excel 3 trang tính',
    request=InterviewReportExportSerializer,
    responses={(200, XLSX_CONTENT_TYPE): OpenApiTypes.BINARY},
)
class EmployerInterviewReportXlsxView(APIView):
    permission_classes = [IsEmployer]
    throttle_classes = with_default_throttles(WriteScopedRateThrottle)
    throttle_scope = 'table_export'

    def post(self, request):
        document, stem = _build_document(request, resource='interview_report_xlsx')
        content = build_interview_report_xlsx(document)
        response = HttpResponse(content, content_type=XLSX_CONTENT_TYPE)
        response['Content-Disposition'] = f'attachment; filename="{stem}.xlsx"'
        response['Cache-Control'] = 'private, no-store'
        return response


@extend_schema(
    tags=['applications'],
    summary='Xếp hàng tạo PDF A4 báo cáo phỏng vấn & đánh giá ứng viên',
    request=InterviewReportExportSerializer,
    responses={202: OpenApiTypes.OBJECT},
)
class EmployerInterviewReportPdfView(APIView):
    permission_classes = [IsEmployer]
    throttle_classes = with_default_throttles(WriteScopedRateThrottle)
    throttle_scope = 'table_export'

    def post(self, request):
        with transaction.atomic():
            document, stem = _build_document(request, resource='interview_report_pdf')
            token = request_interview_report_pdf(request.user.pk, document, f'{stem}.pdf')
            language = get_language() or 'vi'
            transaction.on_commit(lambda: render_interview_report_pdf.delay(token, language))
        return Response(
            {'token': token, 'status': 'pending'},
            status=status.HTTP_202_ACCEPTED,
        )


@extend_schema(
    tags=['applications'],
    summary='Trạng thái tệp PDF báo cáo phỏng vấn; ?download=1 tải tệp khi đã sẵn sàng',
    parameters=[OpenApiParameter('download', bool)],
    responses={
        (200, 'application/json'): OpenApiTypes.OBJECT,
        (200, PDF_CONTENT_TYPE): OpenApiTypes.BINARY,
    },
)
class EmployerInterviewReportPdfResultView(APIView):
    permission_classes = [IsEmployer]

    def get(self, request, token):
        ensure_recruiter_candidate_data_access(request.user)
        job = interview_report_pdf_job(request.user.pk, token)
        if job is None:
            raise ValidationError(
                {'token': _('Kết quả đã hết hạn, hãy xuất lại báo cáo phỏng vấn.')}
            )
        if job['status'] == 'ready' and parse_bool(request.query_params.get('download'), False):
            response = HttpResponse(job['pdf'], content_type=PDF_CONTENT_TYPE)
            filename = job.get('filename', 'bao-cao-phong-van.pdf')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            response['Cache-Control'] = 'private, no-store'
            return response
        return Response({'status': job['status']}, headers={'Cache-Control': 'private, no-store'})
