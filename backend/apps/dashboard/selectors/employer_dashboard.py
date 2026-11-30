"""Cross-domain read model for the employer workspace dashboard."""

from collections import defaultdict
from datetime import timedelta

from django.db.models import Count, DateTimeField, F, OuterRef, Q, Subquery, Sum, Value
from django.db.models.functions import Coalesce, Least, TruncDate
from django.utils import timezone

from apps.applications.models import Application
from apps.applications.selectors import (
    recruiter_due_application_tasks,
    recruiter_flash_badge_state,
)
from apps.campaigns.models import CampaignActivity, RecruitmentCampaign
from apps.employers.models import RecruiterProfile
from apps.employers.selectors import build_employer_onboarding_steps, build_employer_readiness
from apps.jobs.models import Job, JobState, job_effective_state_expression, job_state_counts
from apps.messaging.selectors import recruiter_active_interviews
from common.storage.media import media_url_from_value
from common.vietnam_time import VIETNAM_TZ, vietnam_day_start, vietnam_today

EXPIRING_TASK_WINDOW_DAYS = 7
DASHBOARD_CAMPAIGNS_LIMIT = 5
DASHBOARD_JOBS_PER_CAMPAIGN = 3
DASHBOARD_INTERVIEWS_LIMIT = 8
DASHBOARD_TASKS_LIMIT = 8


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


def _active_campaigns(user, *, now):
    latest_activity = CampaignActivity.objects.filter(campaign_id=OuterRef('pk')).order_by(
        '-occurred_at', '-id'
    )
    base_qs = RecruitmentCampaign.objects.filter(
        owner__user=user,
        status=RecruitmentCampaign.Status.ACTIVE,
    )
    total_active = base_qs.count()
    if not total_active:
        return [], 0

    campaigns = list(
        base_qs.annotate(
            last_activity_at=Coalesce(
                Subquery(latest_activity.values('occurred_at')[:1], output_field=DateTimeField()),
                F('updated_at'),
            ),
        ).order_by('-last_activity_at', '-created_at', '-id')[:DASHBOARD_CAMPAIGNS_LIMIT]
    )
    campaign_ids = [campaign.pk for campaign in campaigns]

    job_stats = {
        row['campaign_id']: row
        for row in Job.objects.filter(campaign_id__in=campaign_ids)
        .annotate(effective_state=job_effective_state_expression(at=now))
        .values('campaign_id')
        .annotate(
            job_count=Count('id'),
            active_job_count=Count('id', filter=Q(effective_state=JobState.ACTIVE)),
            headcount=Coalesce(Sum('number_of_vacancies'), Value(0)),
        )
    }
    app_stats = {
        row['job__campaign_id']: row
        for row in Application.objects.filter(
            job__campaign_id__in=campaign_ids,
            is_current=True,
            recruiter_deleted_at__isnull=True,
        )
        .values('job__campaign_id')
        .annotate(
            application_count=Count('id'),
            candidate_count=Count('candidate_id', distinct=True),
            unviewed_count=Count('id', filter=Q(status=Application.Status.SUBMITTED)),
            accepted_count=Count(
                'candidate_id',
                filter=Q(status=Application.Status.ACCEPTED),
                distinct=True,
            ),
        )
    }

    jobs_by_campaign = defaultdict(list)
    job_rows = (
        Job.objects.filter(campaign_id__in=campaign_ids)
        .annotate(
            effective_state=job_effective_state_expression(at=now),
            closes_on=Least('deadline', TruncDate('visibility_ends_at', tzinfo=VIETNAM_TZ)),
        )
        .filter(effective_state=JobState.ACTIVE)
        .order_by('campaign_id', '-created_at', '-id')
        .values(
            'id',
            'campaign_id',
            'public_id',
            'code',
            'title',
            'effective_state',
            'created_at',
            'published_at',
            'first_approved_at',
            'deadline',
            'closes_on',
            'view_count',
        )
    )
    displayed_job_ids = []
    for row in job_rows:
        bucket = jobs_by_campaign[row['campaign_id']]
        if len(bucket) < DASHBOARD_JOBS_PER_CAMPAIGN:
            bucket.append(row)
            displayed_job_ids.append(row['id'])

    job_status_counts = {
        job_id: dict.fromkeys(Application.Status.values, 0) for job_id in displayed_job_ids
    }
    if displayed_job_ids:
        status_rows = (
            Application.objects.filter(
                job_id__in=displayed_job_ids,
                is_current=True,
                recruiter_deleted_at__isnull=True,
            )
            .values('job_id', 'status')
            .annotate(total=Count('id'))
        )
        for row in status_rows:
            job_status_counts[row['job_id']][row['status']] = row['total']

    result = []
    for campaign in campaigns:
        c_job_stats = job_stats.get(campaign.pk, {})
        c_app_stats = app_stats.get(campaign.pk, {})
        serialized_jobs = []
        for job in jobs_by_campaign[campaign.pk]:
            by_status = job_status_counts[job['id']]
            serialized_jobs.append(
                {
                    'public_id': job['public_id'],
                    'code': job['code'],
                    'title': job['title'],
                    'status': job['effective_state'],
                    'status_label': JobState(job['effective_state']).label,
                    'is_expired': job['effective_state'] == JobState.EXPIRED,
                    'created_at': job['created_at'],
                    'published_at': job['published_at'],
                    'first_approved_at': job['first_approved_at'],
                    'deadline': job['deadline'],
                    'closes_on': job['closes_on'],
                    'view_count': job['view_count'],
                    'application_summary': {
                        'total': sum(by_status.values()),
                        'by_status': by_status,
                    },
                }
            )
        result.append(
            {
                'public_id': campaign.public_id,
                'name': campaign.name,
                'slug': campaign.slug or '',
                'status': campaign.status,
                'status_label': campaign.get_status_display(),
                'start_date': campaign.start_date,
                'target_date': campaign.target_date,
                'is_continuous': campaign.is_continuous,
                'headcount': c_job_stats.get('headcount', 0),
                'job_count': c_job_stats.get('job_count', 0),
                'active_job_count': c_job_stats.get('active_job_count', 0),
                'candidate_count': c_app_stats.get('candidate_count', 0),
                'application_count': c_app_stats.get('application_count', 0),
                'unviewed_count': c_app_stats.get('unviewed_count', 0),
                'accepted_count': c_app_stats.get('accepted_count', 0),
                'jobs': serialized_jobs,
            }
        )
    return result, total_active


def _upcoming_interviews(user, *, candidate_data_access, now):
    if not candidate_data_access:
        return []
    entries = recruiter_active_interviews(user, now=now, limit=DASHBOARD_INTERVIEWS_LIMIT)
    return [
        {
            'public_id': entry['interview'].public_id,
            'conversation_public_id': entry['interview'].conversation.public_id,
            'application_public_id': entry['interview'].application.public_id,
            'candidate_name': (
                entry['interview'].conversation.candidate.full_name
                or entry['interview'].conversation.candidate.email
            ),
            'candidate_avatar_url': media_url_from_value(
                entry['interview'].conversation.candidate.avatar_url
            )
            or None,
            'job_public_id': entry['interview'].conversation.job.public_id,
            'job_title': entry['interview'].conversation.job.title,
            'starts_at': entry['interview'].starts_at,
            'ends_at': entry['ends_at'],
            'duration_minutes': entry['interview'].duration_minutes,
            'timing_state': entry['timing_state'],
            'mode': entry['interview'].mode,
            'location': entry['interview'].location,
            'meeting_url': entry['interview'].meeting_url,
            'status': entry['interview'].status,
        }
        for entry in entries
    ]


def _end_of_vn_day(target_date):
    return vietnam_day_start(target_date + timedelta(days=1)) - timedelta(seconds=1)


def _due_tasks(user, *, jobs, company, now):
    today = vietnam_today(now)
    horizon = today + timedelta(days=EXPIRING_TASK_WINDOW_DAYS)
    high_cutoff = now + timedelta(hours=24)
    tasks = []

    expiring_jobs = (
        jobs.annotate(
            effective_state=job_effective_state_expression(at=now),
            closes_on=Least('deadline', TruncDate('visibility_ends_at', tzinfo=VIETNAM_TZ)),
        )
        .filter(effective_state=JobState.ACTIVE, closes_on__gte=today, closes_on__lte=horizon)
        .order_by('closes_on', '-created_at')
        .values('public_id', 'title', 'closes_on')[:5]
    )
    for row in expiring_jobs:
        due_at = _end_of_vn_day(row['closes_on'])
        tasks.append(
            {
                'id': f'job_expiring:{row["public_id"]}',
                'kind': 'job_expiring',
                'subject_public_id': row['public_id'],
                'subject_title': row['title'],
                'due_at': due_at,
                'due_date': row['closes_on'],
                'count': None,
                'urgency': 'high' if row['closes_on'] <= today + timedelta(days=1) else 'medium',
            }
        )

    ending_campaigns = (
        RecruitmentCampaign.objects.filter(
            owner__user=user,
            status=RecruitmentCampaign.Status.ACTIVE,
            is_continuous=False,
            target_date__gte=today,
            target_date__lte=horizon,
        )
        .order_by('target_date', '-created_at')
        .values('public_id', 'name', 'target_date')[:5]
    )
    for row in ending_campaigns:
        due_at = _end_of_vn_day(row['target_date'])
        tasks.append(
            {
                'id': f'campaign_ending:{row["public_id"]}',
                'kind': 'campaign_ending',
                'subject_public_id': row['public_id'],
                'subject_title': row['name'],
                'due_at': due_at,
                'due_date': row['target_date'],
                'count': None,
                'urgency': 'high' if row['target_date'] <= today + timedelta(days=1) else 'medium',
            }
        )

    app_tasks = recruiter_due_application_tasks(
        company_id=company.pk if company else None,
        user_id=user.pk,
        at=now,
        limit=5,
    )
    for item in app_tasks:
        tasks.append(
            {
                'id': f'{item["kind"]}:{item["subject_public_id"]}',
                'kind': item['kind'],
                'subject_public_id': item['subject_public_id'],
                'subject_title': item['subject_title'],
                'due_at': item['due_at'],
                'due_date': vietnam_today(item['due_at']),
                'count': item['count'],
                'urgency': 'high' if item['due_at'] <= high_cutoff else 'medium',
            }
        )

    tasks.sort(key=lambda item: (item['due_at'], item['id']))
    return tasks[:DASHBOARD_TASKS_LIMIT]


def build_employer_dashboard(user):
    now = timezone.now()
    recruiter = RecruiterProfile.objects.select_related(
        'user',
        'company',
        'verification_case',
        'work_location',
    ).get(user=user)
    jobs = Job.objects.filter(posted_by=user)
    applications = Application.objects.filter(job__posted_by=user, is_current=True)
    verification = build_employer_onboarding_steps(recruiter)
    company = recruiter.company if verification['company_linked'] else None
    readiness = build_employer_readiness(recruiter, onboarding=verification)
    verification_case = getattr(recruiter, 'verification_case', None)
    active_campaigns, active_campaigns_total = _active_campaigns(user, now=now)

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
        # Huy hiệu Sấm Chớp (ADR-0027): tiến độ của chính người đăng tin tại công ty này.
        'flash_badge': recruiter_flash_badge_state(company_id=company.pk, user_id=user.pk, at=now)
        if company
        else None,
        'active_campaigns': active_campaigns,
        'active_campaigns_total': active_campaigns_total,
        'upcoming_interviews': _upcoming_interviews(
            user,
            candidate_data_access=readiness['candidate_data_access'],
            now=now,
        ),
        'due_tasks': _due_tasks(user, jobs=jobs, company=company, now=now),
    }
