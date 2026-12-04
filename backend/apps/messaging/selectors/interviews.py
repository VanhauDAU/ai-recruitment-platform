"""Đọc lịch phỏng vấn cho trang lịch: NTD (người tổ chức, người phỏng vấn, owner) và ứng viên.

Người đăng tin là người tổ chức và là người duy nhất thao tác được trên lịch. Đồng nghiệp
được mời phỏng vấn, và owner xem cả công ty, chỉ thấy buổi hẹn ở dạng rút gọn (ADR-0035).
"""

from datetime import timedelta

from django.db.models import Count, Exists, IntegerField, OuterRef, Prefetch, Q, Subquery
from django.db.models.functions import Coalesce

from apps.accounts.models import User
from apps.applications.models import ApplicationReview, ApplicationReviewLink
from apps.employers.selectors import build_employer_readiness, employer_readiness_queryset
from common.vietnam_time import vietnam_day_start, vietnam_today

from ..domain import InterviewAccess
from ..models import InterviewAppointment, company_colleagues, recruiter_company_role

Status = InterviewAppointment.Status
# Lịch còn hiệu lực: chiếm giờ của người phỏng vấn và được đếm trên ô số liệu.
LIVE_STATUSES = (Status.PROPOSED, Status.ACCEPTED, Status.RESCHEDULE_REQUESTED)
MAX_DURATION = timedelta(minutes=480)


class CalendarScope:
    MINE = 'mine'
    COMPANY = 'company'


def _joined(user_id):
    return Exists(
        InterviewAppointment.interviewers.through.objects.filter(
            interviewappointment_id=OuterRef('pk'), user_id=user_id
        )
    )


def _evaluating(user_id):
    return Exists(
        InterviewAppointment.evaluators.through.objects.filter(
            interviewappointment_id=OuterRef('pk'), user_id=user_id
        )
    )


def _people():
    return User.objects.select_related('recruiter_profile').only(
        'id', 'public_id', 'full_name', 'email', 'recruiter_profile__position_title'
    )


def _base():
    return InterviewAppointment.objects.select_related(
        'conversation__job__posted_by__recruiter_profile',
        'conversation__candidate',
        'application',
    ).prefetch_related(
        Prefetch('interviewers', queryset=_people()),
        Prefetch('evaluators', queryset=_people()),
    )


def with_review_state(queryset, user):
    """Số phiếu của mỗi vòng và người xem đã chấm chưa, một query cho cả danh sách."""
    counts = (
        ApplicationReview.objects.filter(interview=OuterRef('pk'))
        .order_by()
        .values('interview')
        .annotate(total=Count('id'))
        .values('total')
    )
    return queryset.annotate(
        review_count=Coalesce(Subquery(counts, output_field=IntegerField()), 0),
        my_review=Exists(
            ApplicationReview.objects.filter(
                interview=OuterRef('pk'),
                author_id=user.pk,
                source=ApplicationReview.Source.MEMBER,
            )
        ),
    )


def recruiter_interviews_queryset(user, *, scope=CalendarScope.MINE, evaluating=False):
    """Lịch người gọi tổ chức hoặc được mời; owner xem cả công ty với ``scope=company``.

    ``evaluating``: gồm cả vòng người gọi chỉ được mời chấm (mở một buổi, lịch sử hồ sơ);
    trang lịch không hiện các vòng này như buổi họ phải dự.
    """
    queryset = _base()
    if scope == CalendarScope.COMPANY:
        company_id, is_owner = recruiter_company_role(user)
        if is_owner:
            return queryset.filter(conversation__company_id=company_id)
    mine = Q(conversation__job__posted_by=user) | _joined(user.pk)
    if evaluating:
        mine |= _evaluating(user.pk)
    return queryset.filter(mine)


def interview_review_board(interview, viewer, access):
    """Phiếu, thành viên và link của một vòng theo quyền xem của ``viewer``.

    Chấm độc lập: người phỏng vấn/người chấm chỉ thấy phiếu người khác sau khi đã gửi
    phiếu của mình; người tổ chức và owner thấy tất cả; link chỉ người tổ chức thấy.
    """
    reviews = list(
        ApplicationReview.objects.filter(interview=interview)
        .select_related('author', 'link')
        .order_by('submitted_at', 'id')
    )
    mine = next(
        (
            review
            for review in reviews
            if review.source == ApplicationReview.Source.MEMBER and review.author_id == viewer.pk
        ),
        None,
    )
    reviewed = {
        review.author_id for review in reviews if review.source == ApplicationReview.Source.MEMBER
    }
    sees_all = access in (InterviewAccess.ORGANIZER, InterviewAccess.COMPANY) or mine is not None
    organizer = access == InterviewAccess.ORGANIZER
    links = (
        list(
            ApplicationReviewLink.objects.filter(interview=interview)
            .select_related('review')
            .order_by('created_at', 'id')
        )
        if organizer
        else []
    )
    return {
        'reviews': reviews if sees_all else [],
        'hidden_count': 0 if sees_all else len(reviews),
        'mine': mine,
        'members': [
            (user, member_access, user.pk in reviewed)
            for user, member_access in interview.round_members()
        ],
        'links': links,
    }


def filter_interviews(queryset, params):
    """Bộ lọc của trang lịch (khoảng ngày đã được kiểm tra ở tầng API)."""
    start, end = params.get('start'), params.get('end')
    if start:
        queryset = queryset.filter(starts_at__gte=start)
    if end:
        queryset = queryset.filter(starts_at__lt=end)
    if params.get('application'):
        queryset = queryset.filter(application__public_id=params['application'])
    if params.get('interview'):
        queryset = queryset.filter(public_id=params['interview'])
    if params.get('job'):
        queryset = queryset.filter(conversation__job__public_id=params['job'])
    if params.get('mode'):
        queryset = queryset.filter(mode=params['mode'])
    if params.get('member'):
        member = params['member']
        queryset = queryset.filter(
            Q(conversation__job__posted_by__public_id=member)
            | Exists(
                InterviewAppointment.interviewers.through.objects.filter(
                    interviewappointment_id=OuterRef('pk'), user__public_id=member
                )
            )
        )
    query = (params.get('q') or '').strip()
    if query:
        queryset = queryset.filter(
            Q(conversation__candidate__full_name__icontains=query)
            | Q(conversation__job__title__icontains=query)
            | Q(round_name__icontains=query)
        )
    statuses = params.get('statuses')
    if statuses:
        queryset = queryset.filter(status__in=statuses)
    elif not (params.get('application') or params.get('interview')):
        # Lịch đã bị thay bằng lịch mới chỉ còn ý nghĩa trong lịch sử vòng của hồ sơ.
        queryset = queryset.exclude(status=Status.SUPERSEDED)
    order = ('-starts_at', '-id') if params.get('application') else ('starts_at', 'id')
    return queryset.order_by(*order)


def interview_summary(queryset, *, now):
    """Ô số liệu: số buổi còn hiệu lực hôm nay / tuần này / tháng này và việc cần làm."""
    today = vietnam_today(now)
    day = vietnam_day_start(today)
    week = vietnam_day_start(today - timedelta(days=today.weekday()))
    month = vietnam_day_start(today.replace(day=1))
    next_month = vietnam_day_start((today.replace(day=28) + timedelta(days=4)).replace(day=1))
    live = Q(status__in=LIVE_STATUSES)

    def between(start, end):
        return Count('pk', filter=live & Q(starts_at__gte=start, starts_at__lt=end))

    return queryset.order_by().aggregate(
        today=between(day, day + timedelta(days=1)),
        this_week=between(week, week + timedelta(days=7)),
        this_month=between(month, next_month),
        upcoming=Count('pk', filter=live & Q(starts_at__gte=now)),
        awaiting=Count('pk', filter=Q(status=Status.PROPOSED, starts_at__gte=now)),
        reschedule_requested=Count(
            'pk', filter=Q(status=Status.RESCHEDULE_REQUESTED, starts_at__gte=now)
        ),
    )


def interview_conflicts(user_ids, starts_at, duration_minutes, *, exclude=''):
    """Buổi còn hiệu lực của ``user_ids`` (tổ chức hoặc phỏng vấn) chồng lên khung giờ."""
    end = starts_at + timedelta(minutes=duration_minutes)
    joined = InterviewAppointment.interviewers.through.objects.filter(
        interviewappointment_id=OuterRef('pk'), user_id__in=user_ids
    )
    candidates = (
        _base()
        .filter(
            Q(conversation__job__posted_by_id__in=user_ids) | Exists(joined),
            status__in=LIVE_STATUSES,
            starts_at__lt=end,
            starts_at__gt=starts_at - MAX_DURATION,
        )
        .exclude(public_id=exclude)
        .order_by('starts_at')
    )
    return [item for item in candidates if item.ends_at > starts_at]


def colleague_interviewers_queryset(user):
    """Đồng nghiệp đang hoạt động cùng công ty (không gồm chính mình), theo tên."""
    return (
        company_colleagues(user)
        .only('id', 'public_id', 'full_name', 'email', 'avatar_url')
        .order_by('full_name', 'id')
    )


def colleague_interviewers(user, *, limit=200):
    """Đồng nghiệp kèm cờ ``eligible``: chỉ người được xem dữ liệu ứng viên (đã xác thực,
    DPA hiện hành, không bị tạm khóa) mới mời phỏng vấn được — form hiện người còn lại
    ở dạng mờ thay vì để server từ chối sau khi bấm gửi."""
    company_id, _ = recruiter_company_role(user)
    if company_id is None:
        return []
    profiles = (
        employer_readiness_queryset()
        .filter(
            company_id=company_id,
            user__is_active=True,
            user__is_deleted=False,
            user__status=User.Status.ACTIVE,
        )
        .exclude(user_id=user.pk)
        .select_related('user', 'verification_case')
        .order_by('user__full_name', 'user_id')[:limit]
    )
    return [
        (profile.user, build_employer_readiness(profile)['candidate_data_access'])
        for profile in profiles
    ]


def _candidate_base(candidate):
    return (
        InterviewAppointment.objects.select_related(
            'conversation__job', 'conversation__company', 'application'
        )
        .filter(conversation__candidate=candidate)
        .exclude(status=Status.SUPERSEDED)
    )


def candidate_interview(candidate, public_id):
    return _candidate_base(candidate).filter(public_id=public_id).first()


def candidate_interviews(candidate, *, when='upcoming', now, limit=100):
    """Lịch của ứng viên: sắp tới (chưa kết thúc) hoặc đã qua; bỏ lịch đã bị thay."""
    queryset = _candidate_base(candidate)
    # Buổi dài nhất 8 giờ: lọc thô theo giờ bắt đầu, phần chính xác do giờ kết thúc quyết định.
    if when == 'past':
        rows = queryset.filter(starts_at__lt=now).order_by('-starts_at', '-id')[: limit + 1]
        return [item for item in rows if item.ends_at <= now][:limit]
    rows = queryset.filter(starts_at__gte=now - MAX_DURATION).order_by('starts_at', 'id')
    return [item for item in rows[:limit] if item.ends_at > now]


def next_interviews_by_application(application_ids, *, now):
    """Buổi gần nhất còn hiệu lực (chưa kết thúc) của mỗi hồ sơ, theo ``application_id``."""
    rows = (
        InterviewAppointment.objects.filter(
            application_id__in=application_ids,
            status__in=LIVE_STATUSES,
            starts_at__gte=now - MAX_DURATION,
        )
        .only(
            'id',
            'public_id',
            'application_id',
            'starts_at',
            'duration_minutes',
            'ended_at',
            'status',
            'mode',
        )
        .order_by('application_id', 'starts_at')
    )
    found = {}
    for item in rows:
        if item.ends_at <= now:
            continue
        found.setdefault(item.application_id, item)
    return found
