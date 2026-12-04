"""Ngân sách email theo mức ưu tiên và số liệu trang admin "Email".

Hạn mức của nhà cung cấp (Resend Free: 100 email/ngày) dùng chung cho mọi loại
email. Đếm số email đã gửi trong 24 giờ qua; khi gần cạn, email hàng loạt dừng
trước, rồi tới email giao dịch, để OTP/đặt lại mật khẩu luôn còn chỗ.
"""

import math
from datetime import timedelta

from django.core.cache import cache
from django.db.models import Count, Q
from django.db.models.functions import TruncDate
from django.utils import timezone

from common.email import EmailPriority
from common.vietnam_time import VIETNAM_TZ, vietnam_day_start, vietnam_today

from ..domain import (
    DAILY_BUDGET,
    DEFAULT_EMAIL_DAILY_BUDGET,
    PRIORITY_CEILINGS,
    PROVIDER_PAUSE_KEY,
    PROVIDER_PAUSED,
    EmailDeliveryStatus,
    email_kind_label,
)
from ..models import EmailDelivery
from .settings import get_int_setting

OVERVIEW_DAYS = 7
RECENT_PROBLEMS = 20
PROBLEM_STATUSES = (EmailDeliveryStatus.FAILED, EmailDeliveryStatus.DEFERRED)


def email_daily_budget():
    """``email_daily_budget``; 0 = không giới hạn."""
    return max(get_int_setting('email_daily_budget', DEFAULT_EMAIL_DAILY_BUDGET), 0)


def priority_limit(priority, budget):
    """Số email đã gửi trong 24 giờ mà từ đó ``priority`` bị hoãn; ``None`` = luôn gửi."""
    ratio = PRIORITY_CEILINGS.get(priority)
    if ratio is None or budget <= 0:
        return None
    return math.ceil(budget * ratio)


def provider_quota_paused():
    return bool(cache.get(PROVIDER_PAUSE_KEY))


def admit_email(kind, priority):
    """Lý do hoãn email (chuỗi) hoặc ``None`` khi được gửi (hook ``admit`` của ``common.email``)."""
    if priority == EmailPriority.CRITICAL:
        return None
    if provider_quota_paused():
        return PROVIDER_PAUSED
    limit = priority_limit(priority, email_daily_budget())
    if limit is not None and EmailDelivery.objects.sent_last_24h() >= limit:
        return DAILY_BUDGET
    return None


def _status_counts(rows):
    counts = {status: 0 for status in EmailDeliveryStatus.values}
    for row in rows:
        counts[row['status']] = row['count']
    return counts


def _daily_series(start, days):
    rows = (
        EmailDelivery.objects.filter(created_at__gte=start)
        .annotate(day=TruncDate('created_at', tzinfo=VIETNAM_TZ))
        .values('day', 'status')
        .annotate(count=Count('id'))
    )
    series = {day: dict.fromkeys(EmailDeliveryStatus.values, 0) for day in days}
    for row in rows:
        if row['day'] in series:
            series[row['day']][row['status']] = row['count']
    return [{'date': day.isoformat(), **counts} for day, counts in series.items()]


def _kind_breakdown(start):
    statuses = EmailDeliveryStatus.values
    rows = (
        EmailDelivery.objects.filter(created_at__gte=start)
        .values('kind', 'priority')
        .annotate(
            total=Count('id'),
            **{status: Count('id', filter=Q(status=status)) for status in statuses},
        )
        .order_by('-total', 'kind')
    )
    return [{**row, 'label': email_kind_label(row['kind'])} for row in rows]


def _recent_problems(start):
    rows = EmailDelivery.objects.filter(
        created_at__gte=start, status__in=PROBLEM_STATUSES
    ).order_by('-created_at', '-id')[:RECENT_PROBLEMS]
    return [
        {
            'id': row.pk,
            'kind': row.kind,
            'label': email_kind_label(row.kind),
            'priority': row.priority,
            'status': row.status,
            'recipient_domain': row.recipient_domain,
            'error': row.error,
            'created_at': row.created_at,
        }
        for row in rows
    ]


def email_delivery_overview(*, now=None):
    """Thẻ "24 giờ qua X/ngân sách", chuỗi 7 ngày theo trạng thái, theo loại và lỗi gần nhất."""
    now = now or timezone.now()
    budget = email_daily_budget()
    last_24h = _status_counts(
        EmailDelivery.objects.filter(created_at__gte=now - timedelta(hours=24))
        .values('status')
        .annotate(count=Count('id'))
    )
    today = vietnam_today(now)
    days = [today - timedelta(days=offset) for offset in range(OVERVIEW_DAYS - 1, -1, -1)]
    start = vietnam_day_start(days[0])
    return {
        'budget': budget,
        'sent_24h': last_24h[EmailDeliveryStatus.SENT],
        'last_24h': last_24h,
        'limits': {
            priority: priority_limit(priority, budget)
            for priority in (EmailPriority.TRANSACTIONAL, EmailPriority.BULK)
        },
        'provider_paused': provider_quota_paused(),
        'days': _daily_series(start, days),
        'kinds': _kind_breakdown(start),
        'recent_problems': _recent_problems(start),
    }
