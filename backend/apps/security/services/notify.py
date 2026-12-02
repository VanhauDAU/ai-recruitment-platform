"""Báo cảnh báo bảo mật: realtime cho cổng quản trị, Telegram cho mức cao."""

from django.conf import settings
from django.db import transaction

from apps.realtime.services import notify_admin_queue
from common.portal_paths import admin_app_path

from ..domain import URGENT_SEVERITIES

ALERT_QUEUE = 'security_alerts'


def telegram_alerts_enabled():
    return bool(settings.TELEGRAM_BOT_TOKEN and settings.SECURITY_TELEGRAM_CHAT_ID)


def notify_alert(alert, *, is_new, push_telegram=True):
    notify_admin_queue(ALERT_QUEUE)
    if push_telegram and alert.severity in URGENT_SEVERITIES and telegram_alerts_enabled():
        from ..tasks.alerts import send_security_alert_telegram

        alert_id = alert.pk
        transaction.on_commit(lambda: send_security_alert_telegram.delay(alert_id, is_new))


_ICONS = {'critical': '🚨', 'high': '⚠️'}


def alert_telegram_text(alert, *, is_new):
    from html import escape

    head = 'Cảnh báo bảo mật mới' if is_new else 'Cảnh báo bảo mật nâng mức'
    lines = [
        f'{_ICONS.get(alert.severity, "")} <b>{head}</b>: {escape(alert.get_rule_display())}',
        f'Mức: {escape(alert.get_severity_display())} · lặp {alert.occurrences} lần',
    ]
    if alert.ip:
        lines.append(f'IP: <code>{escape(alert.ip)}</code>')
    if alert.user_id:
        lines.append(f'Tài khoản: <code>{escape(alert.user.public_id)}</code>')
    if alert.incident_deadline:
        lines.append(f'Hạn thông báo sự cố: {alert.incident_deadline:%d/%m/%Y %H:%M} UTC')
    base = settings.ADMIN_FRONTEND_URL.rstrip('/')
    lines.append(f'{base}{admin_app_path(f"/bao-mat/canh-bao?alert={alert.pk}")}')
    return '\n'.join(lines)


def send_alert_to_telegram(alert_id, *, is_new, session=None):
    from common.http.telegram import send_telegram_message

    from ..models import SecurityAlert

    alert = SecurityAlert.objects.select_related('user').filter(pk=alert_id).first()
    if alert is None or not telegram_alerts_enabled():
        return False
    return send_telegram_message(
        settings.SECURITY_TELEGRAM_CHAT_ID,
        alert_telegram_text(alert, is_new=is_new),
        session=session,
    )
