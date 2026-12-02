"""Nhật ký truy cập dữ liệu cá nhân: ai xem/xuất dữ liệu của ai (từ ``SecurityEvent``)."""

from ..domain import EventKind
from ..models import SecurityEvent


def pii_access_queryset(
    *, actor=None, actor_public_id=None, subject=None, resource=None, date_from=None, date_to=None
):
    """``actor`` khác ``None`` giới hạn về một người truy cập (admin thường chỉ xem của mình)."""
    queryset = SecurityEvent.objects.filter(kind=EventKind.PII_ACCESS).select_related('user')
    if actor is not None:
        queryset = queryset.filter(user=actor)
    if actor_public_id:
        queryset = queryset.filter(user__public_id=actor_public_id)
    if subject:
        queryset = queryset.filter(metadata__subject=subject)
    if resource:
        queryset = queryset.filter(metadata__resource=resource)
    if date_from:
        queryset = queryset.filter(created_at__gte=date_from)
    if date_to:
        queryset = queryset.filter(created_at__lt=date_to)
    return queryset
