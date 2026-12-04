"""Handing one recruiter's jobs and campaigns at a company to another member, or closing
running ones when nobody at the company takes them over (ADR-0046)."""

from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from apps.campaigns.models import RecruitmentCampaign
from apps.jobs.models import Job, JobStatusHistory, give_back_hidden_time
from common.i18n import recipient_language

from ..models import (
    EmployerCompanyLinkEvent,
    EmployerComplianceHold,
    EmployerNotification,
    RecruiterProfile,
)
from ..models.representation import eligible_representatives_queryset
from .company_membership import company_owners
from .notifications import emit_employer_event


def _release_account_holds(job_ids, campaign_ids):
    """A hold placed because the previous poster's account was locked ends with the handover."""
    now = timezone.now()
    jobs = Job.objects.filter(pk__in=job_ids, policy_hold=Job.PolicyHold.TEMPORARY_LOCK)
    give_back_hidden_time(jobs, since=F('policy_held_at'), now=now)
    jobs.update(policy_hold=Job.PolicyHold.NONE, policy_held_at=None)
    RecruitmentCampaign.objects.filter(
        pk__in=campaign_ids, policy_hold=RecruitmentCampaign.PolicyHold.TEMPORARY_LOCK
    ).update(policy_hold=RecruitmentCampaign.PolicyHold.NONE, policy_held_at=None)


def _manager_company(user):
    manager = RecruiterProfile.objects.select_related('company').filter(user=user).first()
    if (
        manager is None
        or manager.company_id is None
        or not company_owners(manager.company).filter(pk=manager.pk).exists()
    ):
        raise PermissionDenied(
            _('Chỉ quản lý công ty đã xác thực mới giao lại được tin tuyển dụng.')
        )
    return manager.company


def handover_resources(company, source):
    """The jobs and campaigns ``source`` (a RecruiterProfile) is responsible for at ``company``."""
    jobs = Job.objects.filter(company=company, posted_by_id=source.user_id)
    company_q = Q(company=company) | Q(jobs__company=company)
    if source.company_id == company.pk:
        company_q |= Q(company__isnull=True)
    campaigns = RecruitmentCampaign.objects.filter(owner=source).filter(company_q)
    return jobs, campaigns.distinct()


def eligible_handover_receiver(company, public_id):
    return (
        eligible_representatives_queryset()
        .select_for_update(of=('self',))
        .select_related('user')
        .filter(company=company, public_id=public_id)
        .exclude(
            pk__in=EmployerComplianceHold.objects.filter(
                status=EmployerComplianceHold.Status.ACTIVE
            ).values('recruiter_id')
        )
        .first()
    )


def default_handover_receiver(company, *, exclude_recruiter_id=None):
    """Owner đủ điều kiện nhận công việc mặc định tại ``company`` (hoặc None)."""
    queryset = company_owners(company).exclude(
        pk__in=EmployerComplianceHold.objects.filter(
            status=EmployerComplianceHold.Status.ACTIVE
        ).values('recruiter_id')
    )
    if exclude_recruiter_id is not None:
        queryset = queryset.exclude(pk=exclude_recruiter_id)
    return queryset.order_by('created_at', 'pk').first()


def transfer_company_resources(company, source, target, *, actor):
    """Chuyển toàn bộ tin tuyển dụng và chiến dịch của ``source`` tại ``company`` sang ``target``."""
    if source.company_id == company.pk:
        RecruitmentCampaign.objects.filter(owner=source, company__isnull=True).update(
            company=company
        )
    jobs, campaigns = handover_resources(company, source)
    job_ids = list(jobs.select_for_update(of=('self',)).values_list('pk', flat=True))
    campaign_ids = list(campaigns.values_list('pk', flat=True))
    if not job_ids and not campaign_ids:
        return {'job_count': 0, 'campaign_count': 0}

    RecruitmentCampaign.objects.filter(pk__in=campaign_ids).update(owner=target, company=company)
    Job.objects.filter(pk__in=job_ids).update(posted_by=target.user)
    _release_account_holds(job_ids, campaign_ids)

    EmployerCompanyLinkEvent.objects.create(
        recruiter=source,
        company=company,
        actor=actor,
        event_type=EmployerCompanyLinkEvent.EventType.RESOURCES_HANDED_OVER,
        reason=f'Giao cho {target.user.full_name or target.user.email}',
        impact_snapshot={
            'target_recruiter_public_id': target.public_id,
            'job_ids': job_ids,
            'campaign_ids': campaign_ids,
        },
    )
    giver = source.user.full_name or source.user.email
    with recipient_language(target.user):
        handed_over_message = _(
            'Bạn được giao %(jobs)s tin tuyển dụng và %(campaigns)s chiến dịch '
            'của %(giver)s, kèm toàn bộ hồ sơ ứng tuyển.'
        ) % {'jobs': len(job_ids), 'campaigns': len(campaign_ids), 'giver': giver}
    emit_employer_event(
        recipient=target.user,
        actor=actor,
        event_type=EmployerNotification.EventType.JOBS_HANDED_OVER,
        dedupe_key=f'jobs-handed-over:{source.public_id}:{target.public_id}:{min(job_ids or [0])}',
        message=handed_over_message,
        subject_public_id=company.public_id,
    )
    if source.company_id == company.pk:
        with recipient_language(source.user):
            handed_away_message = _(
                'Quản lý công ty đã giao tin tuyển dụng của bạn cho %(target)s.'
            ) % {'target': target.user.full_name or target.user.email}
        emit_employer_event(
            recipient=source.user,
            actor=actor,
            event_type=EmployerNotification.EventType.JOBS_HANDED_OVER,
            dedupe_key=f'jobs-handed-away:{source.public_id}:{target.public_id}:{min(job_ids or [0])}',
            message=handed_away_message,
            subject_public_id=company.public_id,
        )
    return {'job_count': len(job_ids), 'campaign_count': len(campaign_ids)}


def close_recruiter_open_resources(company, source, *, actor=None):
    """Đóng các tin đang tuyển và dừng các chiến dịch đang mở khi không giao cho người khác."""
    now = timezone.now()
    if source.company_id == company.pk:
        RecruitmentCampaign.objects.filter(owner=source, company__isnull=True).update(
            company=company
        )
    active_job_ids = list(
        Job.objects.select_for_update(of=('self',))
        .filter(company=company, posted_by_id=source.user_id, status=Job.Status.ACTIVE)
        .values_list('pk', flat=True)
    )
    if active_job_ids:
        Job.objects.filter(pk__in=active_job_ids).update(status=Job.Status.CLOSED, updated_at=now)
        JobStatusHistory.objects.bulk_create(
            [
                JobStatusHistory(
                    job_id=job_id,
                    from_status=Job.Status.ACTIVE,
                    to_status=Job.Status.CLOSED,
                    changed_by=actor,
                    actor_role=JobStatusHistory.ActorRole.SYSTEM,
                    note='Đóng tin tự động khi nhà tuyển dụng rời công ty.',
                )
                for job_id in active_job_ids
            ]
        )

    open_campaigns = RecruitmentCampaign.objects.filter(owner=source, company=company).exclude(
        status__in=RecruitmentCampaign.TERMINAL_STATUSES
    )
    completed = open_campaigns.filter(first_activated_at__isnull=False).update(
        status=RecruitmentCampaign.Status.COMPLETED,
        ended_at=now,
        ended_by=RecruitmentCampaign.EndedBy.SYSTEM,
        updated_at=now,
    )
    cancelled = open_campaigns.filter(first_activated_at__isnull=True).update(
        status=RecruitmentCampaign.Status.CANCELLED,
        ended_at=now,
        ended_by=RecruitmentCampaign.EndedBy.SYSTEM,
        updated_at=now,
    )
    return {'closed_jobs': len(active_job_ids), 'stopped_campaigns': completed + cancelled}


@transaction.atomic
def hand_over_recruiter_resources(manager_user, *, source_id, target_id):
    """Give every job and campaign ``source_id`` holds at the company to ``target_id``."""
    company = _manager_company(manager_user)
    source = (
        RecruiterProfile.objects.select_for_update(of=('self',))
        .select_related('user')
        .filter(public_id=source_id)
        .first()
    )
    if source is None:
        raise NotFound(_('Không tìm thấy người đang giữ tin tuyển dụng.'))
    target = eligible_handover_receiver(company, target_id)
    if target is None:
        raise ValidationError(
            {'target': _('Chỉ giao được cho thành viên của công ty đã xác thực tài khoản.')}
        )
    if target.pk == source.pk:
        raise ValidationError({'target': _('Hãy chọn một thành viên khác.')})

    result = transfer_company_resources(company, source, target, actor=manager_user)
    if not result['job_count'] and not result['campaign_count']:
        raise ValidationError({'detail': _('Người này không còn tin tuyển dụng nào tại công ty.')})
    return result
