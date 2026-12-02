"""Luật phát hiện mối đe dọa, chạy ngay sau khi một ``SecurityEvent`` được ghi.

Mỗi luật đếm sự kiện liên quan trong cửa sổ trượt bằng truy vấn có index
(``kind``/``ip``/``user`` + ``created_at``) và gọi ``raise_alert``; cảnh báo cùng
fingerprint đang mở sẽ được gộp thay vì tạo mới.
"""

from django.conf import settings
from django.db.models import Count
from django.utils import timezone

from ..domain import AlertRule, AlertSeverity, EventKind
from ..domain import detection as limits
from ..models import SecurityEvent
from .alerts import raise_alert
from .ip_rules import auto_block_ip


def _recent(kind, window, **filters):
    return SecurityEvent.objects.filter(
        kind=kind, created_at__gte=timezone.now() - window, **filters
    )


def _login_failed(event):
    if event.identifier_hash:
        failures = _recent(
            EventKind.LOGIN_FAILED,
            limits.BRUTE_FORCE_ACCOUNT.window,
            identifier_hash=event.identifier_hash,
        ).count()
        if failures >= limits.BRUTE_FORCE_ACCOUNT.count:
            raise_alert(
                rule=AlertRule.BRUTE_FORCE_ACCOUNT,
                severity=AlertSeverity.MEDIUM,
                fingerprint=f'brute:{event.identifier_hash}',
                ip=event.ip,
                evidence={'failures': failures, 'portal': event.portal, 'last_ip': event.ip},
            )
    if event.ip:
        identities = (
            _recent(EventKind.LOGIN_FAILED, limits.CREDENTIAL_STUFFING.window, ip=event.ip)
            .values('identifier_hash')
            .distinct()
            .count()
        )
        if identities >= limits.CREDENTIAL_STUFFING.count:
            alert = raise_alert(
                rule=AlertRule.CREDENTIAL_STUFFING,
                severity=AlertSeverity.HIGH,
                fingerprint=f'stuffing:{event.ip}',
                ip=event.ip,
                evidence={'distinct_accounts': identities, 'country': event.country},
            )
            auto_block_ip(
                event.ip,
                reason=f'Tự chặn: thử {identities} tài khoản khác nhau trong 10 phút',
                minutes=settings.SECURITY_AUTO_BLOCK_MINUTES,
                alert=alert,
            )
    spraying = _recent(EventKind.LOGIN_FAILED, limits.PASSWORD_SPRAYING.window).aggregate(
        total=Count('id'), ips=Count('ip', distinct=True)
    )
    if (
        spraying['total'] >= limits.PASSWORD_SPRAYING.count
        and spraying['ips'] >= limits.PASSWORD_SPRAYING_MIN_IPS
    ):
        raise_alert(
            rule=AlertRule.PASSWORD_SPRAYING,
            severity=AlertSeverity.HIGH,
            fingerprint='spraying',
            evidence={'failures': spraying['total'], 'distinct_ips': spraying['ips']},
        )


def _admin_login(event):
    if event.portal != 'admin' or event.user_id is None:
        return
    reasons = []
    home = settings.SECURITY_ADMIN_HOME_COUNTRIES
    if event.country and home and event.country not in home:
        reasons.append('foreign_country')
    history = SecurityEvent.objects.filter(
        kind=EventKind.LOGIN_SUCCESS,
        user_id=event.user_id,
        created_at__gte=timezone.now() - limits.ADMIN_LOCATION_HISTORY,
    ).exclude(pk=event.pk)
    if event.ip and history.exists() and not history.filter(ip=event.ip).exists():
        reasons.append('new_ip')
    if reasons:
        raise_alert(
            rule=AlertRule.ADMIN_NEW_LOCATION,
            severity=AlertSeverity.MEDIUM,
            fingerprint=f'admin_location:{event.user_id}:{event.ip}',
            user=event.user,
            ip=event.ip,
            evidence={'reasons': reasons, 'country': event.country, 'user_agent': event.user_agent},
        )


def _count_rule(event, *, kind, threshold, rule, severity, subject):
    filters = {'user_id': event.user_id} if subject == 'user' else {'ip': event.ip}
    if None in filters.values():
        return
    total = _recent(kind, threshold.window, **filters).count()
    if total >= threshold.count:
        key = event.user_id if subject == 'user' else event.ip
        raise_alert(
            rule=rule,
            severity=severity,
            fingerprint=f'{rule}:{key}',
            user=event.user if subject == 'user' else None,
            ip=event.ip,
            evidence={'events': total, 'path': event.metadata.get('path', '')},
        )


def evaluate_event(event):
    kind = event.kind
    if kind == EventKind.LOGIN_FAILED:
        _login_failed(event)
    elif kind == EventKind.LOGIN_SUCCESS:
        _admin_login(event)
    elif kind == EventKind.REFRESH_REUSE:
        raise_alert(
            rule=AlertRule.REFRESH_TOKEN_REUSE,
            severity=AlertSeverity.HIGH,
            fingerprint=f'refresh_reuse:{event.user_id}',
            user=event.user,
            ip=event.ip,
            evidence=event.metadata,
        )
    elif kind == EventKind.UPLOAD_MALWARE:
        raise_alert(
            rule=AlertRule.UPLOAD_MALWARE,
            severity=AlertSeverity.CRITICAL,
            fingerprint=f'malware:{event.metadata.get("signature_sha256") or event.pk}',
            user=event.user,
            ip=event.ip,
            evidence=event.metadata,
        )
    elif kind == EventKind.ADMIN_PERMISSION_DENIED:
        subject = 'user' if event.user_id else 'ip'
        _count_rule(
            event,
            kind=kind,
            threshold=limits.ADMIN_PROBING,
            rule=AlertRule.ADMIN_PROBING,
            severity=AlertSeverity.HIGH,
            subject=subject,
        )
    elif kind == EventKind.THROTTLE_BLOCKED:
        _count_rule(
            event,
            kind=kind,
            threshold=limits.THROTTLE_ABUSE,
            rule=AlertRule.THROTTLE_ABUSE,
            severity=AlertSeverity.LOW,
            subject='user' if event.user_id else 'ip',
        )
    elif kind == EventKind.MFA_FAILED:
        _count_rule(
            event,
            kind=kind,
            threshold=limits.MFA_BRUTE_FORCE,
            rule=AlertRule.MFA_BRUTE_FORCE,
            severity=AlertSeverity.HIGH,
            subject='user',
        )
    elif kind == EventKind.PII_ACCESS:
        _count_rule(
            event,
            kind=kind,
            threshold=limits.PII_MASS_ACCESS,
            rule=AlertRule.PII_MASS_ACCESS,
            severity=AlertSeverity.HIGH,
            subject='user',
        )
