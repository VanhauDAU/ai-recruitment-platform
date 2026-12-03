"""Gọi Telegram Bot API (góp ý, cảnh báo bảo mật, duyệt SĐT NTD)."""

import logging

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

TELEGRAM_API = 'https://api.telegram.org/bot{token}/{method}'
TELEGRAM_MESSAGE_LIMIT = 4096


class TelegramDeliveryError(Exception):
    """Lỗi tạm thời (mạng, 429, 5xx): task gọi nên thử lại."""


def call_telegram(method, payload, *, session=None):
    """Kết quả (``result``) của Bot API; ``None`` khi Telegram từ chối hẳn. Không log token."""
    session = session or requests
    try:
        response = session.post(
            TELEGRAM_API.format(token=settings.TELEGRAM_BOT_TOKEN, method=method),
            json=payload,
            timeout=settings.TELEGRAM_TIMEOUT_SECONDS,
        )
    except (requests.Timeout, requests.ConnectionError) as error:
        raise TelegramDeliveryError('telegram_unreachable') from error
    if response.status_code == 429 or response.status_code >= 500:
        raise TelegramDeliveryError(f'telegram_{response.status_code}')
    if response.status_code >= 400:
        logger.warning(
            'Telegram rejected a request.',
            extra={'status_code': response.status_code, 'method': method},
        )
        return None
    try:
        return response.json().get('result', True)
    except ValueError:
        return True


def send_telegram_message(chat_id, text, *, reply_markup=None, session=None):
    """Tin nhắn đã gửi (dict) hoặc ``True``; ``False`` khi Telegram từ chối (sai token/chat)."""
    payload = {
        'chat_id': chat_id,
        'text': text[:TELEGRAM_MESSAGE_LIMIT],
        'parse_mode': 'HTML',
        'disable_web_page_preview': True,
    }
    if reply_markup:
        payload['reply_markup'] = reply_markup
    result = call_telegram('sendMessage', payload, session=session)
    return False if result is None else result
