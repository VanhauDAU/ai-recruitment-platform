"""Cross-domain read model for the employer workspace dashboard."""

from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone

from apps.applications.models import Application
from apps.applications.selectors import recruiter_flash_badge_state
from apps.employers.models import RecruiterProfile
from apps.employers.selectors import build_employer_onboarding_steps, build_employer_readiness
from apps.jobs.models import Job, JobState, job_effective_state_expression, job_state_counts
from apps.messaging.selectors import interview_summary, recruiter_interviews_queryset
from common.vietnam_time import vietnam_day_start, vietnam_today

# Tin đang tuyển sắp hết hạn nộp hồ sơ hoặc hết thời gian hiển thị trong chừng này ngày.
EXPIRING_WITHIN_DAYS = 7
RECENT_LIMIT = 5


def _reached(prefix=''):
    """Số hồ sơ đã tới từng bước: hồ sơ phỏng vấn rồi bị loại vẫn tính ở các bước đã qua.

    ``prefix`` là đường quan hệ khi đếm qua tin (``applications__``); khi đó chỉ đếm hồ sơ
    hiện hành, giống tập ``applications`` của bảng tin.
    """
    current = {f'{prefix}is_current': True} if prefix else {}

    def count(**lookups):
        conditions = {**current, **{f'{prefix}{key}': value for key, value in lookups.items()}}
        return Count(f'{prefix}id', filter=Q(**conditions)) if conditions else Count('id')

    return {
        'received': count(),
        'shortlisted': count(shortlisted_at__isnull=False),
        'interviewed': count(interviewed_at__isnull=False),
        'accepted': count(accepted_at__isnull=False),
        'rejected': count(status=Application.Status.REJECTED),
    }


def _summary(user, jobs, applications):
    now = timezone.now()
    today = vietnam_today(now)
    states = job_state_counts(jobs, at=now)
    expiring = (
        jobs.annotate(state=job_effective_state_expression(at=now))
        .filter(state=JobState.ACTIVE)
        .filter(
            Q(deadline__lte=today + timedelta(days=EXPIRING_WITHIN_DAYS))
            | Q(visibility_ends_at__lte=now + timedelta(days=EXPIRING_WITHIN_DAYS))
        )
        .count()
    )
    # Hai cửa sổ 7 ngày liền nhau theo lịch Việt Nam, tính cả hôm nay.
    this_week = vietnam_day_start(today - timedelta(days=6))
    last_week = vietnam_day_start(today - timedelta(days=13))
    application_counts = applications.aggregate(
        total=Count('id'),
        new=Count('id', filter=Q(status=Application.Status.SUBMITTED)),
        this_week=Count('id', filter=Q(applied_at__gte=this_week)),
        last_week=Count('id', filter=Q(applied_at__gte=last_week, applied_at__lt=this_week)),
    )
    interviews = interview_summary(recruiter_interviews_queryset(user), now=now)
    return {
        'jobs_total': sum(states.values()),
        'jobs_active': states[JobState.ACTIVE],
        'jobs_hidden': states[JobState.HIDDEN],
        'jobs_draft': states[JobState.DRAFT],
        'jobs_expiring_soon': expiring,
        'applications_total': application_counts['total'],
        'applications_new': application_counts['new'],
        'applications_this_week': application_counts['this_week'],
        'applications_last_week': application_counts['last_week'],
        'interviews_today': interviews['today'],
        'interviews_upcoming': interviews['upcoming'],
    }


def _recent_jobs(jobs):
    rows = jobs.annotate(
        effective_state=job_effective_state_expression(),
        **{f'pipeline_{key}': value for key, value in _reached('applications__').items()},
    ).order_by('-created_at')[:RECENT_LIMIT]
    return [
        {
            'public_id': job.public_id,
            'title': job.title,
            'status': job.effective_state,
            'status_label': JobState(job.effective_state).label,
            'deadline': job.deadline,
            'view_count': job.view_count,
            'created_at': job.created_at,
            'pipeline': {key: getattr(job, f'pipeline_{key}') for key in _reached()},
        }
        for job in rows
    ]


def _recent_applications(applications):
    return [
        {
            'public_id': application.public_id,
            'candidate_name': application.candidate.full_name or application.candidate.email,
            'job_public_id': application.job.public_id,
            'job_title': application.job.title,
            'submitted_cv_title': application.submitted_cv_title,
            'status': application.status,
            'status_label': application.get_status_display(),
            'applied_at': application.applied_at,
        }
        for application in applications.filter(recruiter_deleted_at__isnull=True)
        .select_related('candidate', 'job')
        .order_by('-applied_at')[:RECENT_LIMIT]
    ]


def build_employer_dashboard(user):
    recruiter = RecruiterProfile.objects.select_related(
        'user',
        'company',
        'verification_case',
    ).get(user=user)
    jobs = Job.objects.filter(posted_by=user)
    applications = Application.objects.filter(job__posted_by=user, is_current=True)
    verification = build_employer_onboarding_steps(recruiter)
    company = recruiter.company if verification['company_linked'] else None
    readiness = build_employer_readiness(recruiter, onboarding=verification)
    verification_case = getattr(recruiter, 'verification_case', None)

    return {
        'account': {
            'public_id': user.public_id,
            'recruiter_verification_status': (
                verification_case.status if verification_case else 'none'
            ),
            'verification': verification,
        },
        'summary': _summary(user, jobs, applications),
        'funnel': applications.aggregate(**_reached()),
        # Huy hiệu Sấm Chớp (ADR-0027): tiến độ của chính người đăng tin tại công ty này.
        'flash_badge': recruiter_flash_badge_state(company_id=company.pk, user_id=user.pk)
        if company
        else None,
        'recent_jobs': _recent_jobs(jobs),
        'recent_applications': (
            _recent_applications(applications) if readiness['candidate_data_access'] else []
        ),
    }
