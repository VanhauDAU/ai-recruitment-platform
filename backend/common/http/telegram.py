"""Gửi một tin nhắn Telegram qua Bot API (dùng chung cho góp ý và cảnh báo bảo mật)."""

import logging

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

TELEGRAM_API = 'https://api.telegram.org/bot{token}/sendMessage'
TELEGRAM_MESSAGE_LIMIT = 4096


class TelegramDeliveryError(Exception):
    """Lỗi tạm thời (mạng, 429, 5xx): task gọi nên thử lại."""


def send_telegram_message(chat_id, text, *, session=None):
    """True khi gửi được; False khi Telegram từ chối hẳn (sai token/chat). Không log token."""
    session = session or requests
    try:
        response = session.post(
            TELEGRAM_API.format(token=settings.TELEGRAM_BOT_TOKEN),
            json={
                'chat_id': chat_id,
                'text': text[:TELEGRAM_MESSAGE_LIMIT],
                'parse_mode': 'HTML',
                'disable_web_page_preview': True,
            },
            timeout=settings.TELEGRAM_TIMEOUT_SECONDS,
        )
    except (requests.Timeout, requests.ConnectionError) as error:
        raise TelegramDeliveryError('telegram_unreachable') from error
    if response.status_code == 429 or response.status_code >= 500:
        raise TelegramDeliveryError(f'telegram_{response.status_code}')
    if response.status_code >= 400:
        logger.warning('Telegram rejected a message.', extra={'status_code': response.status_code})
        return False
    return True
