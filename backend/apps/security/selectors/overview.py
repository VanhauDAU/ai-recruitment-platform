"""Số liệu trang Tổng quan bảo mật (superuser, cache ngắn)."""

from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.db.models import Count, Q
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.accounts.models import AdminMfaDevice, User
from apps.accounts.selectors import admin_session_summary
from apps.accounts.services import cloudflare_access_enforced
from apps.privacy.selectors import admin_data_requests_summary

from ..domain import ACTIVE_STATUSES, EventKind
from ..models import IPRule, SecurityAlert, SecurityEvent
from .alerts import security_alert_summary

CACHE_KEY = 'security:overview'
CACHE_SECONDS = 60
TREND_DAYS = 14
MAX_SUPERUSERS = 3
TREND_KINDS = (EventKind.LOGIN_FAILED, EventKind.THROTTLE_BLOCKED, EventKind.IP_BLOCKED_REQUEST)


def _event_counts(since):
    rows = (
        SecurityEvent.objects.filter(created_at__gte=since)
        .values('kind')
        .annotate(count=Count('id'))
    )
    return {row['kind']: row['count'] for row in rows}


def _trend(now):
    start = (now - timedelta(days=TREND_DAYS - 1)).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    days = [(start + timedelta(days=offset)).date() for offset in range(TREND_DAYS)]
    series = {day: {kind: 0 for kind in TREND_KINDS} | {'alerts': 0} for day in days}
    events = (
        SecurityEvent.objects.filter(created_at__gte=start, kind__in=TREND_KINDS)
        .annotate(day=TruncDate('created_at'))
        .values('day', 'kind')
        .annotate(count=Count('id'))
    )
    for row in events:
        if row['day'] in series:
            series[row['day']][row['kind']] = row['count']
    alerts = (
        SecurityAlert.objects.filter(first_seen_at__gte=start)
        .annotate(day=TruncDate('first_seen_at'))
        .values('day')
        .annotate(count=Count('id'))
    )
    for row in alerts:
        if row['day'] in series:
            series[row['day']]['alerts'] = row['count']
    return [{'date': day.isoformat(), **values} for day, values in series.items()]


def _admins():
    admins = User.objects.filter(role=User.Role.ADMIN, is_deleted=False, status=User.Status.ACTIVE)
    enrolled = AdminMfaDevice.objects.filter(confirmed_at__isnull=False, user__in=admins).count()
    return {
        'total': admins.count(),
        'superusers': admins.filter(is_superuser=True).count(),
        'without_mfa': admins.count() - enrolled,
    }


def _posture(admins):
    """Checklist cấu hình: mỗi mục ``ok`` hoặc không, kèm gợi ý xử lý (đọc từ settings thật)."""
    items = [
        # Hiệu lực thật: máy chủ đã cấu hình VÀ công tắc admin đang bật.
        ('cloudflare_access', cloudflare_access_enforced()),
        ('admin_mfa_required', settings.ADMIN_MFA_REQUIRED),
        ('admins_enrolled', admins['without_mfa'] == 0),
        ('superuser_count', admins['superusers'] <= MAX_SUPERUSERS),
        ('ip_rules_enabled', settings.SECURITY_IP_RULES_ENABLED),
        (
            'telegram_alerts',
            bool(settings.TELEGRAM_BOT_TOKEN and settings.SECURITY_TELEGRAM_CHAT_ID),
        ),
        ('upload_scanning', settings.UPLOAD_QUARANTINE_ENABLED),
        ('new_device_email', settings.SECURITY_NEW_DEVICE_EMAIL_ENABLED),
        ('debug_off', not settings.DEBUG),
    ]
    breach_check = getattr(settings, 'PASSWORD_BREACH_CHECK_ENABLED', None)
    if breach_check is not None:
        items.append(('password_breach_check', bool(breach_check)))
    return [{'key': key, 'ok': bool(ok)} for key, ok in items]


def security_overview():
    cached = cache.get(CACHE_KEY)
    if cached is not None:
        return cached
    now = timezone.now()
    last_day = _event_counts(now - timedelta(days=1))
    last_week = _event_counts(now - timedelta(days=7))
    admins = _admins()
    privacy = admin_data_requests_summary(now=now)
    overview = {
        'generated_at': now,
        'kpis': {
            'failed_logins_24h': last_day.get(EventKind.LOGIN_FAILED, 0),
            'failed_logins_7d': last_week.get(EventKind.LOGIN_FAILED, 0),
            'blocked_requests_24h': last_day.get(EventKind.IP_BLOCKED_REQUEST, 0),
            'throttled_24h': last_day.get(EventKind.THROTTLE_BLOCKED, 0),
            'pii_access_24h': last_day.get(EventKind.PII_ACCESS, 0),
            'active_ip_blocks': IPRule.objects.filter(
                Q(expires_at__isnull=True) | Q(expires_at__gt=now), action='block'
            ).count(),
            'privacy_overdue': privacy.get('overdue', 0),
        },
        'alerts': security_alert_summary(),
        'latest_alerts': list(
            SecurityAlert.objects.filter(status__in=ACTIVE_STATUSES)
            .order_by('-last_seen_at')
            .values('id', 'rule', 'severity', 'status', 'ip', 'occurrences', 'last_seen_at')[:5]
        ),
        'sessions': admin_session_summary(),
        'admins': admins,
        'posture': _posture(admins),
        'trend': _trend(now),
    }
    cache.set(CACHE_KEY, overview, CACHE_SECONDS)
    return overview
