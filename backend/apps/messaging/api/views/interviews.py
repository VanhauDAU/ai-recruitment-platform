"""Trang lịch phỏng vấn: danh sách, số liệu, đặt/sửa lịch từ hồ sơ, tệp .ics (ADR-0035)."""

from datetime import timedelta

from django.db import transaction
from django.http import Http404, HttpResponse
from django.utils import timezone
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
from common.vietnam_time import vietnam_day_start

from ...models import recruiter_company_role
from ...selectors import (
    CalendarScope,
    candidate_interview,
    candidate_interviews,
    filter_interviews,
    interview_conflicts,
    interview_summary,
    recruiter_interviews_queryset,
    with_review_state,
)
from ...services import (
    build_interview_schedule_xlsx,
    interview_ics,
    interview_schedule_pdf_job,
    prepare_interview_schedule,
    present_calendar_interview,
    present_candidate_interview,
    request_interview_schedule_pdf,
    schedule_interview_for_application,
    schedule_interviews_for_applications,
    update_interview_details,
)
from ...tasks import render_interview_schedule_pdf
from ..serializers import (
    ApplicationInterviewBatchSerializer,
    ApplicationInterviewCreateSerializer,
    CandidateInterviewQuerySerializer,
    InterviewCalendarQuerySerializer,
    InterviewConflictQuerySerializer,
    InterviewExportSerializer,
    InterviewSummaryQuerySerializer,
    InterviewUpdateSerializer,
)
from .conversations import PortalView
from .extras import InterviewWriteView

CALENDAR_LIMIT = 500


def _visible(request, scope=CalendarScope.MINE):
    return recruiter_interviews_queryset(request.user, scope=scope)


def _present(interviews, request):
    now = timezone.now()
    return [present_calendar_interview(item, request.user, now) for item in interviews]


def _present_one(request, interview):
    """Đọc lại buổi vừa ghi qua queryset lịch (link chấm, trạng thái phiếu) rồi trình bày."""
    fresh = with_review_state(_visible(request), request.user).get(pk=interview.pk)
    return present_calendar_interview(fresh, request.user)


@extend_schema(
    tags=['messaging'],
    summary='Lịch phỏng vấn của NTD theo khoảng ngày (hoặc của một hồ sơ)',
    parameters=[InterviewCalendarQuerySerializer],
    responses={200: OpenApiTypes.OBJECT},
)
class InterviewCalendarView(InterviewWriteView):
    def get_throttles(self):
        return [] if self.request.method == 'GET' else super().get_throttles()

    def get(self, request):
        query = InterviewCalendarQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        params = dict(query.validated_data)
        if params.get('date_from'):
            params['start'] = vietnam_day_start(params['date_from'])
            params['end'] = vietnam_day_start(params['date_to'] + timedelta(days=1))
        params['statuses'] = params.pop('status', None)
        queryset = with_review_state(
            recruiter_interviews_queryset(request.user, scope=params['scope']),
            request.user,
        )
        rows = filter_interviews(queryset, params)[:CALENDAR_LIMIT]
        return Response(_present(rows, request))

    @extend_schema(
        tags=['messaging'],
        summary='Đặt lịch phỏng vấn cho một hồ sơ (tự mở hội thoại ProCV Connect)',
        request=ApplicationInterviewCreateSerializer,
        responses={201: OpenApiTypes.OBJECT},
    )
    def post(self, request):
        serializer = ApplicationInterviewCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        interview = schedule_interview_for_application(request.user, data.pop('application'), data)
        return Response(_present_one(request, interview), status=status.HTTP_201_CREATED)


@extend_schema(
    tags=['messaging'],
    summary='Đặt lịch phỏng vấn cho nhiều hồ sơ một lần (giờ riêng từng hồ sơ)',
    description=(
        'Mỗi hồ sơ xử lý riêng như đặt lẻ: `results` theo thứ tự `slots`, hồ sơ lỗi có '
        '`error` và `interview` rỗng, hồ sơ khác vẫn được gửi.'
    ),
    request=ApplicationInterviewBatchSerializer,
    responses={200: OpenApiTypes.OBJECT},
)
class InterviewBatchView(InterviewWriteView):
    def post(self, request):
        serializer = ApplicationInterviewBatchSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        slots = [(item['application'], item['starts_at']) for item in data.pop('slots')]
        results = schedule_interviews_for_applications(request.user, slots, data)
        return Response(
            {
                'created': sum(1 for _app, interview, _error in results if interview),
                'results': [
                    {
                        'application': application,
                        'interview': interview and _present_one(request, interview),
                        'error': error,
                    }
                    for application, interview, error in results
                ],
            }
        )


@extend_schema(
    tags=['messaging'],
    summary='Số buổi phỏng vấn hôm nay, tuần này, tháng này và việc cần làm',
    parameters=[InterviewSummaryQuerySerializer],
    responses={200: OpenApiTypes.OBJECT},
)
class InterviewSummaryView(PortalView):
    def get(self, request):
        query = InterviewSummaryQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        params = query.validated_data
        queryset = filter_interviews(_visible(request, params['scope']), params)
        company_id, _is_owner = recruiter_company_role(request.user)
        return Response(
            {
                **interview_summary(queryset, now=timezone.now()),
                'company_scope': company_id is not None,
            }
        )


@extend_schema(
    tags=['messaging'],
    summary='Buổi trùng khung giờ định đặt: của người đang hỏi hoặc của người chấm (email)',
    description=(
        '`includes_me`: buổi người đang hỏi tổ chức; `reviewers`: tên người chấm (theo email '
        'trong `reviewers`) đang giữ link của buổi đó, trên cả công ty. Không có thông tin '
        'ứng viên.'
    ),
    parameters=[InterviewConflictQuerySerializer],
    responses={200: OpenApiTypes.OBJECT},
)
class InterviewConflictsView(PortalView):
    def get(self, request):
        query = InterviewConflictQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        params = query.validated_data
        conflicts = interview_conflicts(
            request.user,
            params['starts_at'],
            params['duration_minutes'],
            reviewers=params.get('reviewers') or (),
            exclude=params.get('exclude', ''),
        )
        return Response(
            [
                {
                    'public_id': item.public_id,
                    'starts_at': item.starts_at,
                    'ends_at': item.ends_at,
                    'includes_me': mine,
                    'reviewers': names,
                    'job_title': item.conversation.job.title,
                    'organizer': (
                        organizer.full_name or organizer.email
                        if (organizer := item.conversation.job.posted_by)
                        else ''
                    ),
                }
                for item, mine, names in conflicts
            ]
        )


@extend_schema(
    tags=['messaging'],
    summary='Sửa tên vòng, địa điểm, link hoặc ghi chú của lịch hẹn',
    request=InterviewUpdateSerializer,
    responses={200: OpenApiTypes.OBJECT},
)
class InterviewDetailView(InterviewWriteView):
    def patch(self, request, public_id):
        serializer = InterviewUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        interview = update_interview_details(request.user, public_id, serializer.validated_data)
        return Response(_present_one(request, interview))


def _ics_response(interview):
    response = HttpResponse(interview_ics(interview), content_type='text/calendar; charset=utf-8')
    response['Content-Disposition'] = f'attachment; filename="phong-van-{interview.public_id}.ics"'
    response['Cache-Control'] = 'private, no-store'
    return response


@extend_schema(
    tags=['messaging'],
    summary='Tải tệp .ics của buổi phỏng vấn (phía NTD)',
    responses={(200, 'text/calendar'): OpenApiTypes.BINARY},
)
class InterviewIcsView(PortalView):
    def get(self, request, public_id):
        interview = _visible(request, CalendarScope.COMPANY).filter(public_id=public_id).first()
        if interview is None:
            raise Http404
        return _ics_response(interview)


@extend_schema(
    tags=['messaging'],
    summary='Lịch phỏng vấn của ứng viên: sắp tới hoặc đã qua',
    parameters=[CandidateInterviewQuerySerializer],
    responses={200: OpenApiTypes.OBJECT},
)
class CandidateInterviewListView(PortalView):
    def get(self, request):
        query = CandidateInterviewQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        now = timezone.now()
        rows = candidate_interviews(request.user, when=query.validated_data['when'], now=now)
        return Response([present_candidate_interview(item, now) for item in rows])


@extend_schema(
    tags=['messaging'],
    summary='Tải tệp .ics của buổi phỏng vấn (phía ứng viên)',
    responses={(200, 'text/calendar'): OpenApiTypes.BINARY},
)
class CandidateInterviewIcsView(PortalView):
    def get(self, request, public_id):
        interview = candidate_interview(request.user, public_id)
        if interview is None:
            raise Http404
        return _ics_response(interview)


XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
PDF_CONTENT_TYPE = 'application/pdf'


def _prepare_schedule_export(request, *, resource):
    ensure_recruiter_candidate_data_access(request.user)
    serializer = InterviewExportSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    params = dict(serializer.validated_data)
    reviewer_email = params['reviewer_email']
    start, end = params['date_from'], params['date_to']
    params['start'] = vietnam_day_start(start)
    params['end'] = vietnam_day_start(end + timedelta(days=1))
    params['statuses'] = params.pop('status', None)
    interviews = list(
        filter_interviews(
            recruiter_interviews_queryset(request.user, scope=params['scope']), params
        ).order_by('starts_at', 'pk')[:CALENDAR_LIMIT]
    )
    emit_security_event(
        'pii_access',
        request=request,
        user=request.user,
        metadata={
            'resource': resource,
            'purpose': 'reviewer' if reviewer_email else 'operations',
            'count': len(interviews),
        },
    )
    company = get_or_create_recruiter(request.user).company
    company_name = company.display_name if company else str(_('Nhà tuyển dụng trên ProCV'))
    period = f'{start:%d/%m/%Y}' if start == end else f'{start:%d/%m/%Y} – {end:%d/%m/%Y}'
    document = prepare_interview_schedule(
        request.user,
        interviews,
        reviewer_email=reviewer_email,
        company_name=company_name,
        period=period,
    )
    stem = f'lich-phong-van-{start:%Y-%m-%d}-{end:%Y-%m-%d}'
    return document, stem


@extend_schema(
    tags=['messaging'],
    summary='Xuất lịch phỏng vấn ra Excel 1 trang tính A4 Ngang (điều phối HR hoặc cho một người chấm)',
    request=InterviewExportSerializer,
    responses={(200, XLSX_CONTENT_TYPE): OpenApiTypes.BINARY},
)
class InterviewExportView(APIView):
    permission_classes = [IsEmployer]
    throttle_classes = with_default_throttles(WriteScopedRateThrottle)
    throttle_scope = 'table_export'

    def post(self, request):
        document, stem = _prepare_schedule_export(request, resource='interviews_xlsx')
        content = build_interview_schedule_xlsx(document)
        response = HttpResponse(content, content_type=XLSX_CONTENT_TYPE)
        response['Content-Disposition'] = f'attachment; filename="{stem}.xlsx"'
        response['Cache-Control'] = 'private, no-store'
        return response


@extend_schema(
    tags=['messaging'],
    summary='Xếp hàng tạo PDF A4 lịch phỏng vấn (bản cho người chấm kèm mã QR link chấm của họ)',
    request=InterviewExportSerializer,
    responses={202: OpenApiTypes.OBJECT},
)
class InterviewExportPdfView(APIView):
    permission_classes = [IsEmployer]
    throttle_classes = with_default_throttles(WriteScopedRateThrottle)
    throttle_scope = 'table_export'

    def post(self, request):
        with transaction.atomic():
            document, stem = _prepare_schedule_export(request, resource='interviews_pdf')
            token = request_interview_schedule_pdf(request.user.pk, document, f'{stem}.pdf')
            language = get_language() or 'vi'
            transaction.on_commit(lambda: render_interview_schedule_pdf.delay(token, language))
        return Response(
            {'token': token, 'status': 'pending'},
            status=status.HTTP_202_ACCEPTED,
        )


@extend_schema(
    tags=['messaging'],
    summary='Trạng thái tệp PDF lịch phỏng vấn; ?download=1 tải tệp khi đã sẵn sàng',
    parameters=[OpenApiParameter('download', bool)],
    responses={
        (200, 'application/json'): OpenApiTypes.OBJECT,
        (200, PDF_CONTENT_TYPE): OpenApiTypes.BINARY,
    },
)
class InterviewExportPdfResultView(APIView):
    permission_classes = [IsEmployer]

    def get(self, request, token):
        ensure_recruiter_candidate_data_access(request.user)
        job = interview_schedule_pdf_job(request.user.pk, token)
        if job is None:
            raise ValidationError({'token': _('Kết quả đã hết hạn, hãy xuất lại lịch phỏng vấn.')})
        if job['status'] == 'ready' and parse_bool(request.query_params.get('download'), False):
            response = HttpResponse(job['pdf'], content_type=PDF_CONTENT_TYPE)
            filename = job.get('filename', 'lich-phong-van.pdf')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            response['Cache-Control'] = 'private, no-store'
            return response
        return Response({'status': job['status']}, headers={'Cache-Control': 'private, no-store'})
