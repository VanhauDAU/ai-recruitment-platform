"""Read queries for job applications."""

from datetime import timedelta

from django.db.models import (
    CharField,
    Count,
    DateTimeField,
    DurationField,
    Exists,
    ExpressionWrapper,
    F,
    Func,
    IntegerField,
    OuterRef,
    Prefetch,
    Q,
    Subquery,
    Value,
)
from django.db.models.functions import Cast, Coalesce, Concat
from django.utils import timezone

from apps.candidates.models import CandidateNotification
from apps.employers.models import RecruiterProfile
from apps.jobs.models import Job, job_effective_state_expression
from apps.matching.selectors import application_match_annotations
from apps.messaging.models import InterviewAppointment
from common.vietnam_time import vietnam_day_start

from ..models import (
    Application,
    ApplicationReminder,
    ApplicationReview,
    ApplicationReviewLink,
    ApplicationStatusHistory,
    CandidateBlock,
    TalentPoolEntry,
    cv_reader_scope,
)


def _history_notice():
    """Candidate notice scheduled by the outer history row (same dedupe key)."""
    return CandidateNotification.objects.filter(
        recipient_id=OuterRef('application__candidate_id'),
        dedupe_key=Concat(
            Value(ApplicationStatusHistory.NOTIFICATION_KEY_PREFIX),
            Cast(OuterRef('pk'), CharField()),
        ),
    )


def candidate_published_history_queryset():
    return ApplicationStatusHistory.objects.published()


def candidate_applications_queryset(candidate):
    return (
        Application.objects.filter(candidate=candidate)
        .select_related('job', 'job__company', 'cv', 'submitted_cv_version')
        .prefetch_related(
            'preferred_locations',
            Prefetch('status_history', queryset=candidate_published_history_queryset()),
            'reminders',
            live_interviews_prefetch(),
        )
        .order_by('-applied_at')
    )


def _recent_jobs_applied_count():
    """Distinct jobs of the same company the candidate applied to recently.

    Company-wide like the blocklist it suggests: spreading applications over
    several colleagues' jobs is still mass-applying.
    """
    since = timezone.now() - timedelta(days=CandidateBlock.MASS_APPLY_WINDOW_DAYS)
    return (
        Application.objects.filter(
            candidate_id=OuterRef('candidate_id'),
            job__company_id=OuterRef('job__company_id'),
            applied_at__gte=since,
        )
        .order_by()
        .values('candidate_id')
        .annotate(jobs=Count('job_id', distinct=True))
        .values('jobs')[:1]
    )


STATUS_GROUPS = {'closed': Application.TERMINAL_STATUSES}
FILTER_GROUPS = {
    **STATUS_GROUPS,
    'open': tuple(
        value for value in Application.Status.values if value not in Application.TERMINAL_STATUSES
    ),
}


def _current_employer_applications(employer):
    from apps.employers.models import recruiter_company_ids

    return Application.objects.filter(
        job__posted_by=employer,
        job__company_id__in=recruiter_company_ids(employer),
        is_current=True,
        recruiter_deleted_at__isnull=True,
    )


def filter_applications_with_interview_or_review(queryset):
    """Chỉ giữ hồ sơ đã từng có vòng phỏng vấn (không tính đổi giờ) hoặc phiếu đánh giá."""
    has_interview = InterviewAppointment.objects.filter(application_id=OuterRef('pk')).exclude(
        status=InterviewAppointment.Status.SUPERSEDED
    )
    has_review = ApplicationReview.objects.filter(application_id=OuterRef('pk'))
    return queryset.filter(Exists(has_interview) | Exists(has_review))


def filter_applications_by_date_range(
    queryset, *, date_from=None, date_to=None, date_field='interview'
):
    """Lọc hồ sơ theo khoảng ngày Việt Nam: theo giờ bắt đầu vòng PV hoặc ngày nộp hồ sơ."""
    if not date_from and not date_to:
        return queryset
    start = vietnam_day_start(date_from) if date_from else None
    end = vietnam_day_start(date_to + timedelta(days=1)) if date_to else None
    if date_field == 'applied':
        if start is not None:
            queryset = queryset.filter(applied_at__gte=start)
        if end is not None:
            queryset = queryset.filter(applied_at__lt=end)
        return queryset
    interviews = InterviewAppointment.objects.filter(application_id=OuterRef('pk')).exclude(
        status=InterviewAppointment.Status.SUPERSEDED
    )
    if start is not None:
        interviews = interviews.filter(starts_at__gte=start)
    if end is not None:
        interviews = interviews.filter(starts_at__lt=end)
    return queryset.filter(Exists(interviews))


LIVE_INTERVIEW_STATUSES = (
    InterviewAppointment.Status.PROPOSED,
    InterviewAppointment.Status.ACCEPTED,
    InterviewAppointment.Status.RESCHEDULE_REQUESTED,
)


def _upcoming_interview_exists():
    """Hồ sơ còn một buổi hẹn hiệu lực chưa kết thúc (cùng nghĩa ``next_interview``)."""
    ends_at = ExpressionWrapper(
        F('starts_at')
        + ExpressionWrapper(
            F('duration_minutes') * timedelta(minutes=1), output_field=DurationField()
        ),
        output_field=DateTimeField(),
    )
    return Exists(
        InterviewAppointment.objects.filter(
            application_id=OuterRef('pk'),
            status__in=LIVE_INTERVIEW_STATUSES,
            ended_at__isnull=True,
        )
        .alias(ends=ends_at)
        .filter(ends__gt=timezone.now())
    )


def _filter_employer_applications(
    queryset,
    job_public_id=None,
    *,
    status=None,
    campaign=None,
    q=None,
    scope=None,
    candidate=None,
    interview=None,
    min_score=None,
):
    if job_public_id:
        queryset = queryset.filter(job__public_id=job_public_id)
    if status in FILTER_GROUPS:
        queryset = queryset.filter(status__in=FILTER_GROUPS[status])
    elif status:
        queryset = queryset.filter(status=status)
    if campaign:
        queryset = queryset.filter(job__campaign__public_id=campaign)
    if candidate:
        queryset = queryset.filter(candidate__public_id=candidate)
    if q:
        queryset = queryset.filter(
            Q(candidate__full_name__icontains=q)
            | Q(candidate__email__icontains=q)
            | Q(job__title__icontains=q)
            | Q(submitted_cv_title__icontains=q)
        )
    if scope == 'unread':
        queryset = queryset.filter(status=Application.Status.SUBMITTED)
    elif scope == 'unanswered':
        queryset = queryset.filter(status__in=Application.UNANSWERED_STATUSES)
    if interview in ('none', 'scheduled'):
        upcoming = _upcoming_interview_exists()
        queryset = queryset.filter(upcoming if interview == 'scheduled' else ~upcoming)
    if min_score := _score(min_score):
        score = application_match_annotations()['ai_match_score']
        queryset = queryset.alias(ai_score_floor=score).filter(ai_score_floor__gte=min_score)
    return queryset


def _score(value):
    try:
        score = int(value)
    except (TypeError, ValueError):
        return None
    return score if 0 < score <= 100 else None


def employer_application_status_counts(employer, job_public_id=None, **filters):
    """Số hồ sơ hiện tại theo từng trạng thái, cùng bộ lọc với danh sách (trừ `status`)."""
    filters.pop('status', None)
    rows = (
        _filter_employer_applications(
            _current_employer_applications(employer), job_public_id, **filters
        )
        .order_by()
        .values('status')
        .annotate(total=Count('id'))
    )
    by_status = {value: 0 for value in Application.Status.values}
    for row in rows:
        by_status[row['status']] = row['total']
    by_status.update(
        {
            group: sum(by_status[value] for value in values)
            for group, values in STATUS_GROUPS.items()
        }
    )
    unanswered = sum(by_status[value] for value in Application.UNANSWERED_STATUSES)
    return {
        'total': sum(by_status[value] for value in Application.Status.values),
        'unanswered': unanswered,
        'by_status': by_status,
    }


def live_interviews_prefetch(now=None):
    """Lịch hẹn còn hiệu lực của hồ sơ (cũ nhất trước) cho nhãn "PV 03/12 10:30".

    Buổi dài nhất 8 giờ nên lọc thô theo giờ bắt đầu; serializer bỏ buổi đã kết thúc.
    """
    now = now or timezone.now()
    return Prefetch(
        'interviews',
        queryset=InterviewAppointment.objects.filter(
            status__in=LIVE_INTERVIEW_STATUSES,
            starts_at__gte=now - timedelta(hours=8),
        )
        .only(
            'id',
            'public_id',
            'application_id',
            'starts_at',
            'duration_minutes',
            'ended_at',
            'status',
        )
        .order_by('starts_at'),
        to_attr='live_interviews',
    )


def employer_applications_queryset(
    employer,
    job_public_id=None,
    *,
    status=None,
    campaign=None,
    q=None,
    scope=None,
    candidate=None,
    interview=None,
    min_score=None,
    ordering=None,
):
    queryset = (
        _current_employer_applications(employer)
        .select_related(
            'candidate',
            'job',
            'cv',
            'submitted_cv_version',
            'submitted_cv_version__template_version',
            'campaign_channel',
        )
        .prefetch_related(
            'preferred_locations',
            live_interviews_prefetch(),
        )
        .annotate(
            candidate_blocked=Exists(
                CandidateBlock.objects.filter(
                    CandidateBlock.active_q(),
                    company_id=OuterRef('job__company_id'),
                    candidate_id=OuterRef('candidate_id'),
                )
            ),
            in_talent_pool=Exists(
                TalentPoolEntry.objects.filter(
                    TalentPoolEntry.active_q(),
                    recruiter_id=OuterRef('job__posted_by_id'),
                    candidate_id=OuterRef('candidate_id'),
                )
            ),
            submission_number=Subquery(
                Application.objects.filter(
                    candidate_id=OuterRef('candidate_id'),
                    job_id=OuterRef('job_id'),
                    applied_at__lte=OuterRef('applied_at'),
                )
                .order_by()
                .annotate(total=Func(F('id'), function='COUNT'))
                .values('total'),
                output_field=IntegerField(),
            ),
            job_effective_state=Subquery(
                Job.objects.filter(pk=OuterRef('job_id'))
                .annotate(state=job_effective_state_expression())
                .values('state')[:1],
                output_field=CharField(),
            ),
            last_reminded_at=Subquery(
                ApplicationReminder.objects.filter(application_id=OuterRef('pk'))
                .order_by('-created_at')
                .values('created_at')[:1]
            ),
            recent_jobs_applied=Coalesce(
                Subquery(_recent_jobs_applied_count(), output_field=IntegerField()), 0
            ),
            candidate_open_jobs=Coalesce(
                Subquery(
                    Application.objects.filter(
                        candidate_id=OuterRef('candidate_id'),
                        job__posted_by_id=OuterRef('job__posted_by_id'),
                        is_current=True,
                        recruiter_deleted_at__isnull=True,
                    )
                    .order_by()
                    .annotate(total=Func(F('id'), function='COUNT'))
                    .values('total'),
                    output_field=IntegerField(),
                ),
                1,
            ),
            **application_match_annotations(),
        )
    )
    queryset = _filter_employer_applications(
        queryset,
        job_public_id,
        status=status,
        campaign=campaign,
        q=q,
        scope=scope,
        candidate=candidate,
        interview=interview,
        min_score=min_score,
    )
    if ordering == 'ai_match':
        return queryset.order_by(F('ai_match_score').desc(nulls_last=True), '-applied_at', '-id')
    order_fields = {
        'oldest': 'applied_at',
        'name': 'candidate__full_name',
        'newest': '-applied_at',
    }
    return queryset.order_by(order_fields.get(ordering, '-applied_at'), '-id')


def recruiter_application_history_queryset(application):
    """Status history with the delivery state of the notice each row scheduled."""
    notice = _history_notice()
    return (
        application.status_history.select_related('changed_by')
        .annotate(
            notice_deliver_after=Subquery(notice.values('deliver_after')[:1]),
            notice_delivered_at=Subquery(notice.values('delivered_at')[:1]),
            notice_cancel_reason=Subquery(notice.values('cancel_reason')[:1]),
            notice_email_sent_at=Subquery(notice.values('email_sent_at')[:1]),
        )
        .order_by('created_at', 'id')
    )


def employer_application_queryset(employer):
    """Applications an employer is authorised to update."""
    from apps.employers.models import recruiter_company_ids

    return Application.objects.filter(
        job__posted_by=employer,
        job__company_id__in=recruiter_company_ids(employer),
        recruiter_deleted_at__isnull=True,
    )


def admin_job_applications_queryset(job, *, params=None):
    """Return read-only application records for one job moderation workspace."""
    params = params or {}
    queryset = (
        Application.objects.filter(job=job)
        .select_related('candidate', 'job', 'submitted_cv_version')
        .prefetch_related('preferred_locations')
    )

    if query := (params.get('q') or '').strip():
        queryset = queryset.filter(
            Q(candidate__full_name__icontains=query)
            | Q(candidate__email__icontains=query)
            | Q(contact_name__icontains=query)
            | Q(contact_email__icontains=query)
            | Q(contact_phone__icontains=query)
            | Q(submitted_cv_title__icontains=query)
        )
    if status_values := [value for value in (params.get('status') or '').split(',') if value]:
        queryset = queryset.filter(status__in=status_values)
    if source := params.get('source'):
        queryset = queryset.filter(source=source)
    if submitted_from := params.get('submitted_from'):
        queryset = queryset.filter(applied_at__date__gte=submitted_from)
    if submitted_to := params.get('submitted_to'):
        queryset = queryset.filter(applied_at__date__lte=submitted_to)

    ordering = {
        'oldest': 'applied_at',
        'name': 'candidate__full_name',
        'status': 'status',
        'newest': '-applied_at',
    }.get(params.get('ordering'), '-applied_at')
    return queryset.order_by(ordering, '-id')


def recruiter_application_snapshot_queryset(recruiter):
    """Snapshots are private to the recruiter who posted the job."""
    from apps.employers.models import recruiter_company_ids

    return _snapshot_queryset(
        Q(job__posted_by=recruiter, job__company_id__in=recruiter_company_ids(recruiter))
    )


def application_cv_reader_queryset(user):
    """Hồ sơ ``user`` được đọc CV (bản dựng, tệp gốc, hồ sơ trích xuất): người đăng tin, hoặc
    người phỏng vấn / người được mời chấm của một vòng còn hiệu lực (ADR-0042). Chỉ đọc:
    tải và xuất PDF vẫn riêng người đăng tin."""
    return _snapshot_queryset(cv_reader_scope(user))


def _snapshot_queryset(scope):
    return (
        Application.objects.filter(
            scope,
            submitted_cv_version__version_kind='application_snapshot',
            recruiter_deleted_at__isnull=True,
        )
        .select_related(
            'candidate',
            'job',
            'job__company',
            'submitted_cv_version',
            'submitted_cv_version__template_version',
            'submitted_cv_version__parent_version',
        )
        .prefetch_related('preferred_locations')
        .distinct()
    )


def recruiter_review_links_queryset(application):
    return (
        ApplicationReviewLink.objects.filter(application=application)
        .select_related('review', 'interview')
        .order_by('-created_at', '-id')
    )


def review_contacts(company_id, query='', limit=8):
    """Người công ty từng mời chấm (gợi ý khi nhập email): mỗi email một dòng, tên và lần
    mời gần nhất. Chỉ email đã được xác nhận (người nhận đã mở link hoặc đã gửi phiếu), nên
    email gõ nhầm không bao giờ thành gợi ý."""
    links = (
        ApplicationReviewLink.objects.filter(application__job__company_id=company_id)
        .filter(Q(last_opened_at__isnull=False) | Q(review__isnull=False))
        .exclude(email='')
    )
    query = (query or '').strip()
    if query:
        links = links.filter(Q(email__icontains=query) | Q(reviewer_name__icontains=query))
    contacts = {}
    for name, email, created_at in links.order_by('-created_at').values_list(
        'reviewer_name', 'email', 'created_at'
    )[:200]:
        if email not in contacts:
            contacts[email] = {'name': name, 'email': email, 'last_invited_at': created_at}
            if len(contacts) >= limit:
                break
    return list(contacts.values())


def recruiter_reviews_queryset(application):
    return (
        ApplicationReview.objects.filter(application=application)
        .select_related('link', 'author', 'interview')
        .order_by('-submitted_at', '-id')
    )


def recruiter_is_company_owner(recruiter):
    """Owners see and lift every block of the company, not only their own."""
    return RecruiterProfile.objects.filter(
        user=recruiter, company__isnull=False, company_role=RecruiterProfile.CompanyRole.OWNER
    ).exists()


def recruiter_candidate_blocks_queryset(recruiter):
    """Blocks in force for the recruiter's company, or their own when unlinked."""
    company_id = (
        RecruiterProfile.objects.filter(user=recruiter).values_list('company_id', flat=True).first()
    )
    scope = Q(company_id=company_id) if company_id else Q(recruiter=recruiter)
    return (
        CandidateBlock.objects.filter(scope, CandidateBlock.active_q())
        .select_related('candidate', 'recruiter', 'source_application__job')
        .order_by('-created_at', '-id')
    )


def previous_submissions_queryset(application):
    """Earlier submissions to the same job, replaced by ``application``; read-only."""
    return Application.objects.filter(
        candidate_id=application.candidate_id,
        job_id=application.job_id,
        is_current=False,
        recruiter_deleted_at__isnull=True,
    ).order_by('-applied_at', '-id')
