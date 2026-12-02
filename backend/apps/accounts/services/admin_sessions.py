"""Thu hồi phiên hàng loạt từ trang Phiên & thiết bị (superuser, ADR-0037)."""

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from django.utils.translation import gettext as _

from common.security.signals import emit_security_event

from ..models import AuthSession, User
from .admin_audit import record_admin_action
from .auth_sessions import revoke_session

MAX_BULK_REVOKE = 200


def _revoke(queryset):
    count = 0
    for session in queryset.select_for_update():
        revoke_session(session)
        count += 1
    return count


def revoke_sessions(*, actor, session_ids=None, ip=None):
    """Thu hồi các phiên được chọn hoặc mọi phiên từ một IP; trả số phiên đã thu hồi."""
    if not session_ids and not ip:
        raise ValidationError({'detail': _('Chọn ít nhất một phiên hoặc một IP.')})
    queryset = AuthSession.objects.filter(AuthSession.live_q())
    queryset = (
        queryset.filter(id__in=session_ids[:MAX_BULK_REVOKE])
        if session_ids
        else queryset.filter(ip_address=ip)
    )
    with transaction.atomic():
        count = _revoke(queryset)
        record_admin_action(
            actor=actor,
            action='revoke_sessions_bulk',
            target_type='auth_session',
            target_public_id=ip or '',
            payload={
                'count': count,
                'ip': ip or '',
                'session_ids': [str(item) for item in (session_ids or [])][:50],
            },
        )
    emit_security_event('sessions_revoked', user=actor, metadata={'count': count, 'ip': ip or ''})
    return count


def revoke_portal_sessions(*, actor, portal, reason):
    """Kill switch: đăng xuất mọi tài khoản của một cổng (trừ chính người thao tác).

    Tăng ``auth_revision`` làm mọi access/refresh token cũ bị từ chối ngay, không cần
    blacklist từng token.
    """
    if portal not in User.Role.values:
        raise ValidationError({'portal': _('Cổng không hợp lệ.')})
    reason = (reason or '').strip()
    if not reason:
        raise ValidationError({'reason': _('Cần ghi lý do.')})
    now = timezone.now()
    with transaction.atomic():
        users = User.objects.filter(role=portal).exclude(pk=actor.pk)
        affected = users.update(auth_revision=F('auth_revision') + 1)
        sessions = (
            AuthSession.objects.filter(AuthSession.live_q(now), portal=portal)
            .exclude(user=actor)
            .update(revoked_at=now)
        )
        payload = {
            'portal': portal,
            'reason': reason[:500],
            'accounts': affected,
            'sessions': sessions,
        }
        record_admin_action(
            actor=actor,
            action='revoke_portal_sessions',
            target_type='portal',
            target_public_id=portal,
            payload=payload,
        )
    emit_security_event('sessions_revoked', user=actor, metadata=payload)
    return payload
