"""Đọc cảnh báo và quy tắc IP cho trang quản trị."""

from django.db.models import Count, Q
from django.utils import timezone

from ..domain import ACTIVE_STATUSES, URGENT_SEVERITIES, AlertStatus
from ..models import IPRule, SecurityAlert

ALERT_ORDERING_FIELDS = {'last_seen_at', 'first_seen_at', 'severity', 'occurrences', 'rule'}


def security_alerts_queryset(*, status=None, severity=None, rule=None, ip=None, ordering=None):
    queryset = SecurityAlert.objects.select_related('user', 'handled_by')
    if status == 'active':
        queryset = queryset.filter(status__in=ACTIVE_STATUSES)
    elif status == 'incident':
        queryset = queryset.filter(incident_deadline__isnull=False)
    elif status:
        queryset = queryset.filter(status=status)
    if severity:
        queryset = queryset.filter(severity__in=severity.split(','))
    if rule:
        queryset = queryset.filter(rule=rule)
    if ip:
        queryset = queryset.filter(ip=ip)
    if (ordering or '').lstrip('-') in ALERT_ORDERING_FIELDS:
        queryset = queryset.order_by(ordering, '-id')
    return queryset


def security_alert_summary():
    """Số cảnh báo theo trạng thái; ``urgent`` = đang mở ở mức cao/nghiêm trọng."""
    active = Q(status__in=ACTIVE_STATUSES)
    counts = SecurityAlert.objects.aggregate(
        total=Count('id'),
        active=Count('id', filter=active),
        open=Count('id', filter=Q(status=AlertStatus.OPEN)),
        acknowledged=Count('id', filter=Q(status=AlertStatus.ACKNOWLEDGED)),
        resolved=Count('id', filter=Q(status=AlertStatus.RESOLVED)),
        false_positive=Count('id', filter=Q(status=AlertStatus.FALSE_POSITIVE)),
        urgent=Count('id', filter=active & Q(severity__in=URGENT_SEVERITIES)),
        incident=Count('id', filter=Q(incident_deadline__isnull=False)),
    )
    return counts


def ip_rules_queryset(*, action=None, include_expired=False):
    queryset = IPRule.objects.select_related('created_by')
    if action:
        queryset = queryset.filter(action=action)
    if not include_expired:
        queryset = queryset.filter(Q(expires_at__isnull=True) | Q(expires_at__gt=timezone.now()))
    return queryset
