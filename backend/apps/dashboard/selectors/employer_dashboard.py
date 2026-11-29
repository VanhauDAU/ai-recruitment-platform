"""Cross-domain read model for the employer workspace dashboard."""

from datetime import timedelta

from django.db.models import Count, Q, Sum, Value
from django.db.models.functions import Coalesce, TruncDate

from apps.applications.models import Application
from apps.applications.selectors import recruiter_flash_badge_state
from apps.employers.models import RecruiterProfile
from apps.employers.selectors import build_employer_onboarding_steps, build_employer_readiness
from apps.jobs.models import Job, JobState, job_effective_state_expression, job_state_counts
from common.vietnam_time import VIETNAM_TZ, vietnam_day_start, vietnam_today


def _summary(jobs, applications):
    states = job_state_counts(jobs)
    views = jobs.aggregate(total=Coalesce(Sum('view_count'), Value(0)))['total']
    application_counts = applications.aggregate(
        total=Count('id'),
        new=Count('id', filter=Q(status=Application.Status.SUBMITTED)),
        shortlisted=Count('id', filter=Q(status=Application.Status.SHORTLISTED)),
        interviewed=Count('id', filter=Q(status=Application.Status.INTERVIEWED)),
    )
    return {
        'jobs_total': sum(states.values()),
        'jobs_active': states[JobState.ACTIVE],
        'jobs_hidden': states[JobState.HIDDEN],
        'jobs_draft': states[JobState.DRAFT],
        'job_views': views,
        'applications_total': application_counts['total'],
        'applications_new': application_counts['new'],
        'applications_shortlisted': application_counts['shortlisted'],
        'applications_interviewed': application_counts['interviewed'],
    }


def _funnel(applications):
    # Reached counts: an application that was interviewed and later rejected
    # still counts at every step it went through.
    return applications.aggregate(
        received=Count('id'),
        shortlisted=Count('id', filter=Q(shortlisted_at__isnull=False)),
        interviewed=Count('id', filter=Q(interviewed_at__isnull=False)),
        accepted=Count('id', filter=Q(accepted_at__isnull=False)),
        rejected=Count('id', filter=Q(status=Application.Status.REJECTED)),
    )


def _application_activity(applications):
    start = vietnam_today() - timedelta(days=6)
    daily = {
        item['day']: item['count']
        for item in applications.filter(applied_at__gte=vietnam_day_start(start))
        .annotate(day=TruncDate('applied_at', tzinfo=VIETNAM_TZ))
        .values('day')
        .annotate(count=Count('id'))
        .order_by('day')
    }
    return [
        {
            'date': (start + timedelta(days=offset)),
            'count': daily.get(start + timedelta(days=offset), 0),
        }
        for offset in range(7)
    ]


def _recent_jobs(jobs):
    return [
        {
            'public_id': job.public_id,
            'title': job.title,
            'status': job.effective_state,
            'status_label': JobState(job.effective_state).label,
            'deadline': job.deadline,
            'application_count': job.application_count,
            'view_count': job.view_count,
            'published_at': job.published_at,
            'created_at': job.created_at,
        }
        for job in jobs.annotate(effective_state=job_effective_state_expression()).order_by(
            '-created_at'
        )[:5]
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
        .order_by('-applied_at')[:5]
    ]


def build_employer_dashboard(user):
    recruiter = (
        RecruiterProfile.objects.select_related(
            'user',
            'company',
            'verification_case',
            'work_location',
        )
        .prefetch_related('recruitment_needs__position_category')
        .get(user=user)
    )
    jobs = Job.objects.filter(posted_by=user)
    applications = Application.objects.filter(job__posted_by=user, is_current=True)
    verification = build_employer_onboarding_steps(recruiter)
    company = recruiter.company if verification['company_linked'] else None
    need = next(iter(recruiter.recruitment_needs.all()), None)
    readiness = build_employer_readiness(recruiter, onboarding=verification)
    verification_case = getattr(recruiter, 'verification_case', None)

    return {
        'account': {
            'public_id': user.public_id,
            'company_public_id': company.public_id if company else None,
            'company_name': company.company_name if company else '',
            'recruiter_verification_status': (
                verification_case.status if verification_case else 'none'
            ),
            'company_size': company.company_size if company else '',
            'work_location_name': recruiter.work_location.name
            if recruiter.work_location_id
            else '',
            'verification': verification,
        },
        'summary': _summary(jobs, applications),
        'funnel': _funnel(applications),
        'application_activity': _application_activity(applications),
        'recruitment_need': None
        if need is None
        else {
            'position_category_name': need.position_category.name,
            'position_level': need.position_level,
            'position_level_label': need.get_position_level_display(),
            'target_date': need.target_date,
            'is_continuous': need.is_continuous,
            'headcount': need.headcount,
        },
        # Huy hiệu Sấm Chớp (ADR-0027): tiến độ của chính người đăng tin tại công ty này.
        'flash_badge': recruiter_flash_badge_state(company_id=company.pk, user_id=user.pk)
        if company
        else None,
        'recent_jobs': _recent_jobs(jobs),
        'recent_applications': (
            _recent_applications(applications) if readiness['candidate_data_access'] else []
        ),
    }
