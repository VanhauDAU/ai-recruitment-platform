"""Trang lịch phỏng vấn: danh sách, số liệu, đặt/sửa lịch từ hồ sơ, tệp .ics (ADR-0035)."""

from datetime import timedelta

from django.http import Http404, HttpResponse
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response

from common.vietnam_time import vietnam_day_start

from ...models import recruiter_company_role
from ...selectors import (
    CalendarScope,
    candidate_interview,
    candidate_interviews,
    colleague_interviewers,
    colleague_interviewers_queryset,
    filter_interviews,
    interview_conflicts,
    interview_summary,
    recruiter_interviews_queryset,
    with_review_state,
)
from ...services import (
    interview_ics,
    present_calendar_interview,
    present_candidate_interview,
    schedule_interview_for_application,
    update_interview_details,
)
from ..serializers import (
    ApplicationInterviewCreateSerializer,
    CandidateInterviewQuerySerializer,
    InterviewCalendarQuerySerializer,
    InterviewConflictQuerySerializer,
    InterviewSummaryQuerySerializer,
    InterviewUpdateSerializer,
)
from .conversations import PortalView
from .extras import InterviewWriteView

# Một lần đọc trang lịch trả tối đa chừng này buổi (khoảng ngày đã giới hạn 92 ngày).
CALENDAR_LIMIT = 500
MAX_COLLEAGUES = 200


def _visible(request, scope=CalendarScope.MINE):
    return recruiter_interviews_queryset(request.user, scope=scope)


def _present(interviews, request):
    now = timezone.now()
    return [present_calendar_interview(item, request.user, now) for item in interviews]


@extend_schema(
    tags=['messaging'],
    summary='Lịch phỏng vấn của NTD theo khoảng ngày (hoặc của một hồ sơ)',
    parameters=[InterviewCalendarQuerySerializer],
    responses={200: OpenApiTypes.OBJECT},
)
class InterviewCalendarView(InterviewWriteView):
    def get_throttles(self):
        # Đọc lịch không tính vào hạn mức đặt lịch.
        return [] if self.request.method == 'GET' else super().get_throttles()

    def get(self, request):
        query = InterviewCalendarQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        params = dict(query.validated_data)
        if params.get('date_from'):
            params['start'] = vietnam_day_start(params['date_from'])
            params['end'] = vietnam_day_start(params['date_to'] + timedelta(days=1))
        params['statuses'] = params.pop('status', None)
        # Mở một buổi hoặc lịch sử vòng của hồ sơ: gồm cả vòng người gọi chỉ được mời chấm.
        evaluating = bool(params.get('interview') or params.get('application'))
        queryset = with_review_state(
            recruiter_interviews_queryset(
                request.user, scope=params['scope'], evaluating=evaluating
            ),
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
        return Response(
            present_calendar_interview(interview, request.user), status=status.HTTP_201_CREATED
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
        _company, is_owner = recruiter_company_role(request.user)
        # Owner mới có bộ lọc "Cả công ty" và theo từng thành viên.
        return Response(
            {**interview_summary(queryset, now=timezone.now()), 'company_scope': is_owner}
        )


@extend_schema(
    tags=['messaging'],
    summary='Buổi phỏng vấn trùng giờ của người tổ chức và người phỏng vấn',
    parameters=[InterviewConflictQuerySerializer],
    responses={200: OpenApiTypes.OBJECT},
)
class InterviewConflictsView(PortalView):
    def get(self, request):
        query = InterviewConflictQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        params = query.validated_data
        people = {request.user.public_id: request.user}
        for user in colleague_interviewers_queryset(request.user).filter(
            public_id__in=params.get('interviewers') or []
        ):
            people[user.public_id] = user
        conflicts = interview_conflicts(
            [user.pk for user in people.values()],
            params['starts_at'],
            params['duration_minutes'],
            exclude=params.get('exclude', ''),
        )
        by_pk = {user.pk: user for user in people.values()}
        results = []
        for item in conflicts:
            # Chỉ nói ai bận lúc nào, không lộ ứng viên của đồng nghiệp.
            busy = [item.conversation.job.posted_by_id, *(u.pk for u in item.interviewers.all())]
            names = [by_pk[pk].full_name or by_pk[pk].email for pk in busy if pk in by_pk]
            results.append(
                {
                    'public_id': item.public_id,
                    'starts_at': item.starts_at,
                    'ends_at': item.ends_at,
                    'people': names,
                }
            )
        return Response(results)


@extend_schema(
    tags=['messaging'],
    summary='Đồng nghiệp cùng công ty mời được làm người phỏng vấn',
    responses={200: OpenApiTypes.OBJECT},
)
class InterviewersView(PortalView):
    def get(self, request):
        return Response(
            [
                {
                    'public_id': user.public_id,
                    'name': user.full_name or user.email,
                    # Tên trùng nhau thì phân biệt bằng email và chức danh.
                    'email': user.email,
                    'position': getattr(user.recruiter_profile, 'position_title', ''),
                    'eligible': ok,
                }
                for user, ok in colleague_interviewers(request.user, limit=MAX_COLLEAGUES)
            ]
        )


@extend_schema(
    tags=['messaging'],
    summary='Sửa tên vòng, người phỏng vấn, địa điểm, link hoặc ghi chú của lịch hẹn',
    request=InterviewUpdateSerializer,
    responses={200: OpenApiTypes.OBJECT},
)
class InterviewDetailView(InterviewWriteView):
    def patch(self, request, public_id):
        serializer = InterviewUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        interview = update_interview_details(request.user, public_id, serializer.validated_data)
        interview = with_review_state(_visible(request), request.user).get(pk=interview.pk)
        return Response(present_calendar_interview(interview, request.user))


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
