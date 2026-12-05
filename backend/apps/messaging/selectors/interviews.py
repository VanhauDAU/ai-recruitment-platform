"""Đọc lịch phỏng vấn cho trang lịch: NTD (người tổ chức, người phỏng vấn, owner) và ứng viên.

Người đăng tin là người tổ chức và là người duy nhất thao tác được trên lịch. Đồng nghiệp
được mời phỏng vấn, và owner xem cả công ty, chỉ thấy buổi hẹn ở dạng rút gọn (ADR-0035).
"""

from datetime import timedelta

from django.db.models import Count, Exists, IntegerField, OuterRef, Prefetch, Q, Subquery
from django.db.models.functions import Coalesce
from django.utils import timezone

from apps.applications.models import ApplicationReview, ApplicationReviewLink
from apps.employers.models import recruiter_company_ids
from common.vietnam_time import vietnam_day_start, vietnam_today

from ..domain import InterviewAccess
from ..models import InterviewAppointment, recruiter_company_role

Status = InterviewAppointment.Status
LIVE_STATUSES = (Status.PROPOSED, Status.ACCEPTED, Status.RESCHEDULE_REQUESTED)
MAX_DURATION = timedelta(minutes=480)


class CalendarScope:
    MINE = 'mine'
    COMPANY = 'company'


def _base():
    """Kèm ``live_links``: link chấm chưa thu hồi của vòng (tên, email, đã chấm chưa)."""
    return InterviewAppointment.objects.select_related(
        'conversation__job__posted_by__recruiter_profile',
        'conversation__candidate',
        'application',
    ).prefetch_related(
        Prefetch(
            'review_links',
            queryset=ApplicationReviewLink.objects.filter(revoked_at__isnull=True)
            .select_related('review')
            .order_by('created_at', 'id'),
            to_attr='live_links',
        )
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


def recruiter_interviews_queryset(user, *, scope=CalendarScope.MINE):
    """Lịch người gọi tổ chức (người đăng tin); ``scope=company``: mọi HR của công ty xem lịch
    cả công ty, buổi của người khác chỉ đọc (ADR-0045)."""
    queryset = _base()
    if scope == CalendarScope.COMPANY:
        company_id, _is_owner = recruiter_company_role(user)
        if company_id is not None:
            return queryset.filter(conversation__company_id=company_id)
    return queryset.filter(
        conversation__job__posted_by=user,
        conversation__company_id__in=recruiter_company_ids(user),
    )


def interview_review_board(interview, viewer, access):
    """Phiếu và link của một vòng: người tổ chức và owner thấy mọi phiếu; link chỉ người tổ
    chức thấy; ``mine`` là phiếu người xem tự chấm trong ProCV."""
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
    links = (
        list(
            ApplicationReviewLink.objects.filter(interview=interview)
            .select_related('review')
            .order_by('created_at', 'id')
        )
        if access == InterviewAccess.ORGANIZER
        else []
    )
    return {'reviews': reviews, 'mine': mine, 'links': links}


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
        queryset = queryset.filter(conversation__job__posted_by__public_id=member)
    if reviewer_email := params.get('reviewer_email'):
        queryset = queryset.filter(
            Exists(
                ApplicationReviewLink.objects.filter(
                    interview_id=OuterRef('pk'), revoked_at__isnull=True, email=reviewer_email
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
        queryset = queryset.exclude(status=Status.SUPERSEDED)
    if params.get('exclude_inactive'):
        now = params.get('now') or timezone.now()
        queryset = queryset.exclude(
            status__in=(Status.CANCELLED, Status.DECLINED, Status.SUPERSEDED)
        ).exclude(status__in=(Status.PROPOSED, Status.RESCHEDULE_REQUESTED), starts_at__lte=now)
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


def interview_conflicts(user, starts_at, duration_minutes, *, reviewers=(), exclude=''):
    """Buổi còn hiệu lực chồng lên khung giờ định đặt: buổi ``user`` tổ chức, và buổi trong
    công ty mà một email ở ``reviewers`` đang giữ link chấm (ADR-0045).

    Trả ``[(buổi, user có bận không, [tên người chấm bận])]``.
    """
    end = starts_at + timedelta(minutes=duration_minutes)
    emails = {email.lower() for email in reviewers if email}
    busy = Q(conversation__job__posted_by=user)
    company_id, _is_owner = recruiter_company_role(user)
    if emails and company_id is not None:
        busy |= Q(conversation__company_id=company_id) & Exists(
            ApplicationReviewLink.objects.filter(
                interview=OuterRef('pk'), revoked_at__isnull=True, email__in=emails
            )
        )
    candidates = (
        _base()
        .filter(busy, status__in=LIVE_STATUSES, starts_at__lt=end)
        .filter(starts_at__gt=starts_at - MAX_DURATION)
        .exclude(public_id=exclude)
        .order_by('starts_at')
    )
    results = []
    for item in candidates:
        if item.ends_at <= starts_at:
            continue
        names = [link.reviewer_name for link in item.live_links if link.email in emails]
        results.append((item, item.conversation.job.posted_by_id == user.pk, names))
    return results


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
