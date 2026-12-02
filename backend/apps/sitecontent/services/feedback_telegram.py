"""Đẩy góp ý / báo lỗi mới sang Telegram để chủ dự án đọc ngay trên điện thoại."""

from __future__ import annotations

from html import escape

from django.conf import settings
from django.utils import timezone

from common.http.telegram import TELEGRAM_MESSAGE_LIMIT, send_telegram_message
from common.http.telegram import (
    TelegramDeliveryError as TelegramDeliveryError,  # task thử lại theo lỗi này
)

from ..models import Feedback

SITE_URL = 'https://procv.site'
CATEGORY_ICONS = {Feedback.Category.BUG: '🐞'}


def telegram_feedback_enabled():
    return bool(settings.TELEGRAM_BOT_TOKEN and settings.TELEGRAM_FEEDBACK_CHAT_ID)


def _device_line(info):
    if not info:
        return ''
    parts = [
        info.get('viewport') and f'màn {info["viewport"]}',
        info.get('dpr') and f'dpr {info["dpr"]}',
        info.get('standalone') and 'web app',
        info.get('touch') and 'cảm ứng',
        info.get('user_agent'),
    ]
    return ' · '.join(str(part) for part in parts if part)


def feedback_message(feedback):
    """Tin nhắn HTML của Telegram; mọi giá trị người dùng nhập đều được escape."""
    icon = CATEGORY_ICONS.get(feedback.category, '💬')
    sender = feedback.user.email if feedback.user else 'Khách'
    lines = [
        f'{icon} <b>{escape(feedback.get_category_display())}</b> · #{feedback.id}',
        f'👤 {escape(sender)} · {timezone.localtime(feedback.created_at):%d/%m %H:%M}',
    ]
    if feedback.satisfaction:
        lines.append(f'⭐ {escape(feedback.get_satisfaction_display())}')
    if feedback.page_url:
        url = (
            feedback.page_url
            if feedback.page_url.startswith('http')
            else SITE_URL + feedback.page_url
        )
        lines.append(f'🔗 {escape(url)}')
    if device := _device_line(feedback.client_info):
        lines.append(f'📱 {escape(device)}')
    contact = ', '.join(value for value in (feedback.phone, feedback.email) if value)
    if contact and not feedback.user:
        lines.append(f'☎️ {escape(contact)}')
    lines += ['', escape(feedback.content)]
    message = '\n'.join(lines)
    return (
        message[: TELEGRAM_MESSAGE_LIMIT - 1] + '…'
        if len(message) > TELEGRAM_MESSAGE_LIMIT
        else message
    )


def send_feedback_to_telegram(feedback_id, *, session=None):
    """Gửi một góp ý; trả False khi chưa cấu hình hoặc góp ý không còn."""
    if not telegram_feedback_enabled():
        return False
    feedback = Feedback.objects.select_related('user').filter(pk=feedback_id).first()
    if feedback is None:
        return False
    return send_telegram_message(
        settings.TELEGRAM_FEEDBACK_CHAT_ID, feedback_message(feedback), session=session
    )
