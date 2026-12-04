"""Ghi nhật ký gửi email và phản ứng khi nhà cung cấp báo hết hạn mức (hook của ``common.email``)."""

from datetime import timedelta
from html import escape

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone

from common.email import recipient_domain
from common.http.telegram import send_telegram_message
from common.portal_paths import admin_app_path
from common.vietnam_time import vietnam_today

from ..domain import PROVIDER_PAUSE_KEY, PROVIDER_PAUSE_SECONDS
from ..models import EmailDelivery

QUOTA_ALERT_KEY = 'email:provider-quota-alert:{day}'


def record_email_delivery(*, kind, priority, recipient, status, error=''):
    EmailDelivery.objects.create(
        kind=kind[:48],
        priority=priority,
        status=status,
        recipient_domain=recipient_domain(recipient)[:253],
        error=error[:500],
    )


def quota_alert_enabled():
    """Cảnh báo đi qua kênh Telegram của Trung tâm bảo mật."""
    return bool(settings.TELEGRAM_BOT_TOKEN and settings.SECURITY_TELEGRAM_CHAT_ID)


def provider_quota_exhausted():
    """Tạm dừng email không quan trọng một giờ; báo admin qua Telegram mỗi ngày một lần."""
    cache.set(PROVIDER_PAUSE_KEY, 1, PROVIDER_PAUSE_SECONDS)
    alert_key = QUOTA_ALERT_KEY.format(day=vietnam_today().isoformat())
    if quota_alert_enabled() and cache.add(alert_key, 1, 26 * 60 * 60):
        from ..tasks.email_delivery import send_email_quota_alert

        transaction.on_commit(send_email_quota_alert.delay)


def quota_alert_text(*, now=None):
    sent = EmailDelivery.objects.sent_last_24h(now=now)
    url = f'{settings.ADMIN_FRONTEND_URL.rstrip("/")}{admin_app_path("/email")}'
    return '\n'.join(
        [
            '📭 <b>Hết hạn mức gửi email</b>: nhà cung cấp từ chối vì đã dùng hết quota.',
            f'Email đã gửi trong 24 giờ qua: {sent}.',
            'Email quan trọng (OTP, mật khẩu, xác thực) vẫn thử gửi; email khác tạm hoãn 1 giờ.',
            escape(url),
        ]
    )


def send_quota_alert_to_telegram(*, session=None):
    if not quota_alert_enabled():
        return False
    return send_telegram_message(
        settings.SECURITY_TELEGRAM_CHAT_ID, quota_alert_text(), session=session
    )


def purge_expired_email_deliveries(*, now=None):
    cutoff = (now or timezone.now()) - timedelta(days=settings.EMAIL_DELIVERY_RETENTION_DAYS)
    deleted, _ = EmailDelivery.objects.filter(created_at__lt=cutoff).delete()
    return deleted
