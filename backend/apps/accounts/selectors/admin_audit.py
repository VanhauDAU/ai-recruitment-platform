"""Read models for the administrator audit log."""

from django.db.models import Max, Q

from ..models import AdminAccessAuditLog

AUDIT_ORDERING_FIELDS = {'created_at', 'action', 'target_type', 'source'}


def current_audit_revision():
    """Mốc audit mới nhất; impact token mang mốc này để phát hiện preview cũ."""

    return AdminAccessAuditLog.objects.aggregate(value=Max('id'))['value'] or 0


def audit_logs_queryset(
    *,
    actor=None,
    action=None,
    target_type=None,
    target_public_id=None,
    actor_public_id=None,
    ip=None,
    q=None,
    date_from=None,
    date_to=None,
    ordering=None,
):
    """Nhật ký thao tác quản trị.

    ``actor=None`` trả toàn hệ thống — chỉ dành cho superuser; view phải tự kiểm
    quyền trước khi bỏ filter actor.
    """
    queryset = AdminAccessAuditLog.objects.select_related('actor')
    if actor is not None:
        queryset = queryset.filter(actor=actor)
    if actor_public_id:
        queryset = queryset.filter(actor__public_id=actor_public_id)
    if action:
        queryset = queryset.filter(action__in=action.split(','))
    if target_type:
        queryset = queryset.filter(target_type=target_type)
    if target_public_id:
        queryset = queryset.filter(target_public_id=target_public_id)
    if ip:
        queryset = queryset.filter(ip=ip)
    if q:
        queryset = queryset.filter(
            Q(actor_identifier__icontains=q)
            | Q(target_public_id__icontains=q)
            | Q(action__icontains=q)
        )
    if date_from:
        queryset = queryset.filter(created_at__gte=date_from)
    if date_to:
        queryset = queryset.filter(created_at__lt=date_to)
    if (ordering or '').lstrip('-') in AUDIT_ORDERING_FIELDS:
        queryset = queryset.order_by(ordering, '-id')
    return queryset
