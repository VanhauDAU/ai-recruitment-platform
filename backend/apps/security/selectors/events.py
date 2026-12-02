"""Đọc sự kiện bảo mật cho trang quản trị."""

from ..domain import hash_identifier
from ..models import SecurityEvent

ORDERING_FIELDS = {'created_at', 'kind', 'severity', 'ip'}


def security_events_queryset(
    *,
    kind=None,
    severity=None,
    portal=None,
    ip=None,
    user_public_id=None,
    identifier=None,
    date_from=None,
    date_to=None,
    ordering=None,
):
    queryset = SecurityEvent.objects.select_related('user')
    if kind:
        queryset = queryset.filter(kind__in=kind.split(','))
    if severity:
        queryset = queryset.filter(severity__in=severity.split(','))
    if portal:
        queryset = queryset.filter(portal=portal)
    if ip:
        queryset = queryset.filter(ip=ip)
    if user_public_id:
        queryset = queryset.filter(user__public_id=user_public_id)
    if identifier:
        queryset = queryset.filter(identifier_hash=hash_identifier(identifier))
    if date_from:
        queryset = queryset.filter(created_at__gte=date_from)
    if date_to:
        queryset = queryset.filter(created_at__lt=date_to)
    field = (ordering or '').lstrip('-')
    if field in ORDERING_FIELDS:
        queryset = queryset.order_by(ordering, '-id')
    return queryset
