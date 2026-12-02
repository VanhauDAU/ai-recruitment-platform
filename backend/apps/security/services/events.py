"""Ghi và dọn sự kiện bảo mật."""

from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone

from common.http.request_context import current_request, request_fingerprint

from ..domain import DEFAULT_SEVERITY, EventKind, hash_identifier
from ..models import SecurityEvent

# Throttle có thể chặn hàng trăm request/phút của cùng một nguồn: chỉ ghi lần
# đầu trong mỗi cửa sổ, đủ để thấy ai bị chặn mà không tự làm phình bảng.
_DEDUPE_SECONDS = {
    EventKind.THROTTLE_BLOCKED: 60,
    EventKind.ADMIN_PERMISSION_DENIED: 3,
    EventKind.IP_BLOCKED_REQUEST: 60,
}


def _is_duplicate(kind, ip, user, metadata):
    window = _DEDUPE_SECONDS.get(kind)
    if not window:
        return False
    scope = metadata.get('scope', '') if isinstance(metadata, dict) else ''
    subject = getattr(user, 'pk', None) or ip or '-'
    return not cache.add(f'security_event:{kind}:{scope}:{subject}', 1, window)


def record_event(kind, *, request=None, user=None, identifier='', portal='', metadata=None):
    """Ghi một sự kiện; trả ``None`` khi bị gộp trùng."""
    kind = EventKind(kind)
    request = request if request is not None else current_request()
    fingerprint = request_fingerprint(request)
    if user is not None and not getattr(user, 'is_authenticated', False):
        user = None
    metadata = dict(metadata or {})
    if _is_duplicate(kind, fingerprint['ip'], user, metadata):
        return None
    return SecurityEvent.objects.create(
        kind=kind,
        severity=DEFAULT_SEVERITY[kind],
        user=user,
        identifier_hash=hash_identifier(identifier),
        portal=(portal or getattr(user, 'role', '') or '')[:20],
        ip=fingerprint['ip'],
        country=fingerprint['country'],
        user_agent=fingerprint['user_agent'],
        session_id=fingerprint['session_id'],
        metadata=metadata,
    )


def purge_expired_security_events(*, now=None):
    cutoff = (now or timezone.now()) - timedelta(days=settings.SECURITY_EVENT_RETENTION_DAYS)
    deleted, _ = SecurityEvent.objects.filter(created_at__lt=cutoff).delete()
    return deleted
