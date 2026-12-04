"""Read models of company join requests."""

from django.db.models import Count, Exists, IntegerField, OuterRef, Subquery, Value
from django.db.models.functions import Coalesce

from apps.campaigns.models import RecruitmentCampaign
from apps.jobs.models import Job
from common.api.params import parse_bool

from ..models import CompanyJoinRequest, CompanyLeaveRequest, RecruiterProfile
from ..models.representation import eligible_owners_queryset


def _has_eligible_owner():
    return Exists(eligible_owners_queryset().filter(company_id=OuterRef('company_id')))


def pending_company_join_request(user):
    """The caller's own request still waiting for an owner, if any."""
    return (
        CompanyJoinRequest.objects.filter(
            recruiter__user=user, status=CompanyJoinRequest.Status.PENDING
        )
        .select_related('company')
        .annotate(has_eligible_owner=_has_eligible_owner())
        .first()
    )


def company_join_requests_for_owner(user):
    """Pending requests to the company the caller owns; empty for members."""
    owner = RecruiterProfile.objects.filter(
        user=user, company_role=RecruiterProfile.CompanyRole.OWNER, company__isnull=False
    ).first()
    if owner is None:
        return CompanyJoinRequest.objects.none()
    return (
        CompanyJoinRequest.objects.filter(
            company_id=owner.company_id, status=CompanyJoinRequest.Status.PENDING
        )
        .select_related('company', 'recruiter__user')
        .annotate(has_eligible_owner=_has_eligible_owner())
        .order_by('created_at', 'id')
    )


def admin_company_join_requests_queryset(params=None):
    """Join requests for administrators; ``awaiting_admin`` keeps those nobody else can decide."""
    params = params or {}
    queryset = (
        CompanyJoinRequest.objects.select_related('company', 'recruiter__user', 'decided_by')
        .annotate(has_eligible_owner=_has_eligible_owner())
        .order_by('created_at', 'id')
    )
    status = params.get('status', CompanyJoinRequest.Status.PENDING)
    if status in CompanyJoinRequest.Status.values:
        queryset = queryset.filter(status=status)
    if params.get('company'):
        queryset = queryset.filter(company__public_id=params['company'])
    if parse_bool(params.get('awaiting_admin')):
        queryset = queryset.filter(has_eligible_owner=False)
    return queryset


def pending_join_requests_awaiting_admin():
    """Pending requests to companies without an eligible owner (admin queue)."""
    return CompanyJoinRequest.objects.filter(status=CompanyJoinRequest.Status.PENDING).exclude(
        _has_eligible_owner()
    )


def _subquery_count(queryset):
    counted = (
        queryset.order_by()
        .annotate(group=Value(1))
        .values('group')
        .annotate(total=Count('pk'))
        .values('total')[:1]
    )
    return Coalesce(Subquery(counted, output_field=IntegerField()), 0)


def _annotated_leave_requests():
    own_jobs = Job.objects.filter(
        posted_by_id=OuterRef('recruiter__user_id'), company_id=OuterRef('company_id')
    )
    open_campaigns = RecruitmentCampaign.objects.filter(
        owner_id=OuterRef('recruiter_id'), company_id=OuterRef('company_id')
    ).exclude(status__in=RecruitmentCampaign.TERMINAL_STATUSES)
    return CompanyLeaveRequest.objects.select_related('company', 'recruiter__user').annotate(
        job_count=_subquery_count(own_jobs),
        active_job_count=_subquery_count(own_jobs.filter(status=Job.Status.ACTIVE)),
        open_campaign_count=_subquery_count(open_campaigns),
    )


def pending_company_leave_request(user):
    """Yêu cầu rời công ty đang chờ duyệt của chính NTD (nếu có)."""
    return (
        _annotated_leave_requests()
        .filter(recruiter__user=user, status=CompanyLeaveRequest.Status.PENDING)
        .first()
    )


def company_leave_requests_for_owner(user):
    """Yêu cầu rời công ty đang chờ của công ty mà ``user`` là quản lý, kèm số tin đang giữ."""
    owner = RecruiterProfile.objects.filter(
        user=user, company_role=RecruiterProfile.CompanyRole.OWNER, company__isnull=False
    ).first()
    if owner is None:
        return CompanyLeaveRequest.objects.none()
    return (
        _annotated_leave_requests()
        .filter(company_id=owner.company_id, status=CompanyLeaveRequest.Status.PENDING)
        .order_by('created_at', 'id')
    )
