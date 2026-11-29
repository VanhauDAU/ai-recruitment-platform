"""Read models cho hàng chờ và chi tiết yêu cầu dữ liệu cá nhân."""

from datetime import timedelta

from django.db.models import Count, Min, Q
from django.utils import timezone
from django.utils.translation import gettext as _

from apps.accounts.models import AdminAccessAuditLog, AuthSession, SocialAccount
from apps.applications.models import Application
from apps.candidates.models import CandidateProfile
from apps.cvs.models import UserCv
from apps.employers.models import CompanyFollow, RecruiterProfile
from apps.jobs.models import Job, SavedJob
from apps.messaging.models import Conversation, Message
from common.api.params import parse_bool
from common.db.search import search_q
from common.vietnam_time import vietnam_day_start

from ..domain import (
    DATA_REQUEST_DUE_SOON_HOURS,
    DATA_REQUEST_SLA_HOURS,
    EXPORT_DOWNLOAD_DAYS,
)
from ..models import DataSubjectRequest

ADMIN_DATA_REQUEST_ORDERING_FIELDS = {
    'created_at': 'created_at',
    'handled_at': 'handled_at',
    'kind': 'kind',
    'status': 'status',
    'account_email': 'user__email',
    'account_role': 'user__role',
}


def own_data_requests(user, *, limit=20):
    return DataSubjectRequest.objects.filter(user=user)[:limit]


def pending_data_requests():
    return DataSubjectRequest.objects.filter(status=DataSubjectRequest.Status.PENDING)


def admin_data_requests_queryset(*, params=None, status=None, kind=None, now=None):
    """Hàng chờ lọc và sắp xếp xác định cho quản trị viên."""
    params = dict(params or {})
    if status is not None and 'status' not in params:
        params['status'] = status
    if kind is not None and 'kind' not in params:
        params['kind'] = kind

    now = now or timezone.now()
    overdue_cutoff = now - timedelta(hours=DATA_REQUEST_SLA_HOURS)
    due_soon_cutoff = now - timedelta(hours=DATA_REQUEST_DUE_SOON_HOURS)
    export_cutoff = now - timedelta(days=EXPORT_DOWNLOAD_DAYS)

    queryset = DataSubjectRequest.objects.select_related('user', 'handled_by')

    if status_value := params.get('status'):
        queryset = queryset.filter(status=status_value)
    if kind_value := params.get('kind'):
        queryset = queryset.filter(kind=kind_value)
    if role_value := params.get('role'):
        queryset = queryset.filter(user__role=role_value)
    if sla_value := params.get('sla'):
        queryset = queryset.filter(status=DataSubjectRequest.Status.PENDING)
        if sla_value == 'overdue':
            queryset = queryset.filter(created_at__lt=overdue_cutoff)
        elif sla_value == 'due_soon':
            queryset = queryset.filter(
                created_at__gte=overdue_cutoff,
                created_at__lt=due_soon_cutoff,
            )
        elif sla_value == 'within_sla':
            queryset = queryset.filter(created_at__gte=due_soon_cutoff)
    if parse_bool(params.get('export_active')):
        queryset = queryset.filter(
            kind=DataSubjectRequest.Kind.EXPORT,
            status=DataSubjectRequest.Status.COMPLETED,
            handled_at__gte=export_cutoff,
        )
    if created_from := params.get('created_from'):
        queryset = queryset.filter(created_at__gte=vietnam_day_start(created_from))
    if created_to := params.get('created_to'):
        queryset = queryset.filter(created_at__lt=vietnam_day_start(created_to + timedelta(days=1)))
    if query := (params.get('q') or '').strip():
        queryset = queryset.filter(
            Q(public_id__icontains=query)
            | Q(user__public_id__icontains=query)
            | Q(user__email__icontains=query)
            | search_q('user__full_name', query)
            | Q(note__icontains=query)
            | Q(resolution_note__icontains=query)
            | Q(handled_by__email__icontains=query)
        )

    default_ordering = (
        'created_at'
        if params.get('status') == DataSubjectRequest.Status.PENDING or params.get('sla')
        else '-created_at'
    )
    ordering = params.get('ordering') or default_ordering
    descending = ordering.startswith('-')
    ordering_field = ADMIN_DATA_REQUEST_ORDERING_FIELDS.get(
        ordering.removeprefix('-'), 'created_at'
    )
    prefix = '-' if descending else ''
    tie_breaker = '-id' if descending else 'id'
    return queryset.order_by(f'{prefix}{ordering_field}', tie_breaker)


def admin_data_requests_summary(*, now=None):
    """Tổng hợp số lượng theo trạng thái và ngưỡng SLA 72 giờ trong một query."""
    now = now or timezone.now()
    overdue_cutoff = now - timedelta(hours=DATA_REQUEST_SLA_HOURS)
    due_soon_cutoff = now - timedelta(hours=DATA_REQUEST_DUE_SOON_HOURS)
    export_cutoff = now - timedelta(days=EXPORT_DOWNLOAD_DAYS)
    pending_filter = Q(status=DataSubjectRequest.Status.PENDING)

    counts = DataSubjectRequest.objects.aggregate(
        total=Count('id'),
        pending=Count('id', filter=pending_filter),
        overdue=Count('id', filter=pending_filter & Q(created_at__lt=overdue_cutoff)),
        due_soon=Count(
            'id',
            filter=pending_filter
            & Q(created_at__gte=overdue_cutoff, created_at__lt=due_soon_cutoff),
        ),
        completed=Count('id', filter=Q(status=DataSubjectRequest.Status.COMPLETED)),
        rejected=Count('id', filter=Q(status=DataSubjectRequest.Status.REJECTED)),
        cancelled=Count('id', filter=Q(status=DataSubjectRequest.Status.CANCELLED)),
        pending_erasure=Count(
            'id', filter=pending_filter & Q(kind=DataSubjectRequest.Kind.ERASURE)
        ),
        pending_export=Count('id', filter=pending_filter & Q(kind=DataSubjectRequest.Kind.EXPORT)),
        export_active=Count(
            'id',
            filter=Q(
                kind=DataSubjectRequest.Kind.EXPORT,
                status=DataSubjectRequest.Status.COMPLETED,
                handled_at__gte=export_cutoff,
            ),
        ),
        oldest_pending_at=Min('created_at', filter=pending_filter),
    )
    counts['sla_hours'] = DATA_REQUEST_SLA_HOURS
    counts['due_soon_hours'] = DATA_REQUEST_DUE_SOON_HOURS
    return counts


def admin_data_request_context(data_request, *, now=None):
    """Thông tin chi tiết tài khoản, dấu vết dữ liệu, cảnh báo chặn và nhật ký xử lý."""
    now = now or timezone.now()
    user = data_request.user
    active_session_count = AuthSession.objects.filter(
        user=user, revoked_at__isnull=True, expires_at__gt=now
    ).count()
    oauth_providers = sorted(
        set(SocialAccount.objects.filter(user=user).values_list('provider', flat=True))
    )
    message_count = Message.objects.filter(sender=user, erased_at__isnull=True).count()
    blockers = []

    if user.is_employer:
        profile = RecruiterProfile.objects.filter(user=user).select_related('company').first()
        company = profile.company if profile and profile.company_id else None
        company_member_count = (
            RecruiterProfile.objects.filter(company_id=company.pk).count() if company else 0
        )
        owner_transfer_required = bool(
            company
            and profile.company_role == RecruiterProfile.CompanyRole.OWNER
            and company_member_count > 1
        )
        if (
            owner_transfer_required
            and data_request.kind == DataSubjectRequest.Kind.ERASURE
            and data_request.status == DataSubjectRequest.Status.PENDING
        ):
            blockers.append(
                _(
                    'Tài khoản đang giữ quyền quản lý công ty có thành viên khác. '
                    'Cần chuyển quyền quản lý công ty trước khi hoàn tất xóa tài khoản.'
                )
            )
        footprint = {
            'company_public_id': company.public_id if company else None,
            'company_name': company.display_name if company else None,
            'company_role': profile.company_role if profile else None,
            'company_role_label': profile.get_company_role_display() if profile else None,
            'company_member_count': company_member_count,
            'jobs_posted_count': Job.objects.filter(posted_by=user).count(),
            'message_count': message_count,
            'active_session_count': active_session_count,
            'company_owner_transfer_required': owner_transfer_required,
        }
    else:
        footprint = {
            'has_profile': CandidateProfile.objects.filter(user=user).exists(),
            'cv_count': UserCv.objects.filter(user=user, is_deleted=False).count(),
            'application_count': Application.objects.filter(candidate=user).count(),
            'saved_job_count': SavedJob.objects.filter(candidate=user).count(),
            'followed_company_count': CompanyFollow.objects.filter(candidate=user).count(),
            'conversation_count': Conversation.objects.filter(candidate=user).count(),
            'message_count': message_count,
            'active_session_count': active_session_count,
        }

    other_requests = list(
        DataSubjectRequest.objects.filter(user=user)
        .exclude(pk=data_request.pk)
        .order_by('-created_at', '-id')[:10]
    )
    audit_events = list(
        AdminAccessAuditLog.objects.filter(
            target_type='data_subject_request',
            target_public_id=data_request.public_id,
        )
        .select_related('actor')
        .order_by('-created_at', '-id')[:20]
    )

    return {
        'account_detail': {
            'public_id': user.public_id,
            'email': user.email,
            'full_name': user.full_name,
            'phone': user.phone,
            'role': user.role,
            'status': user.status,
            'email_verified': user.email_verified,
            'is_deleted': user.is_deleted,
            'deleted_at': user.deleted_at,
            'date_joined': user.date_joined,
            'last_login': user.last_login,
            'preferred_language': user.preferred_language,
            'active_session_count': active_session_count,
            'oauth_providers': oauth_providers,
        },
        'footprint': footprint,
        'blockers': blockers,
        'other_requests': other_requests,
        'audit_events': audit_events,
    }
