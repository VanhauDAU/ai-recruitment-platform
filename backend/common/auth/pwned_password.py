"""Chặn mật khẩu đã lộ trong các vụ rò rỉ dữ liệu (Have I Been Pwned — Pwned Passwords).

k-anonymity: chỉ 5 ký tự hex đầu của SHA-1 rời máy chủ; API trả mọi hậu tố cùng
tiền tố và việc so khớp làm tại chỗ. ``Add-Padding: true`` thêm hậu tố giả (đếm 0)
để kích thước phản hồi không tiết lộ tiền tố. SHA-1 ở đây là định dạng của API,
không dùng để lưu mật khẩu.

Fail-open: lỗi mạng, timeout (2 giây) hay phản hồi lạ đều cho qua — dịch vụ ngoài
không được chặn đăng ký/đổi mật khẩu. Bật/tắt bằng ``PASSWORD_BREACH_CHECK_ENABLED``.
"""

import hashlib
import logging

import requests
from django.conf import settings
from django.core.exceptions import ValidationError
from django.utils.translation import gettext_lazy as _

RANGE_API_URL = 'https://api.pwnedpasswords.com/range/{prefix}'
TIMEOUT_SECONDS = 2

logger = logging.getLogger(__name__)


def pwned_count(password, *, timeout=TIMEOUT_SECONDS):
    """Số lần ``password`` xuất hiện trong dữ liệu rò rỉ; ``None`` nếu không hỏi được."""
    digest = hashlib.sha1(password.encode('utf-8'), usedforsecurity=False).hexdigest().upper()
    prefix, suffix = digest[:5], digest[5:]
    try:
        response = requests.get(
            RANGE_API_URL.format(prefix=prefix),
            headers={'Add-Padding': 'true', 'User-Agent': 'ProCV-password-check'},
            timeout=timeout,
        )
        response.raise_for_status()
    except requests.RequestException as error:
        logger.warning('pwned_password_check_unavailable: %s', type(error).__name__)
        return None
    for line in response.text.splitlines():
        candidate, _separator, count = line.partition(':')
        if candidate.strip().upper() == suffix:
            try:
                return int(count.strip())
            except ValueError:
                return None
    return 0


class PwnedPasswordValidator:
    """Validator của Django: từ chối mật khẩu đã xuất hiện ít nhất ``min_occurrences`` lần."""

    message = _(
        'Mật khẩu này đã xuất hiện trong các vụ rò rỉ dữ liệu, vui lòng chọn mật khẩu khác.'
    )

    def __init__(self, min_occurrences=1):
        self.min_occurrences = min_occurrences

    def validate(self, password, user=None):
        if not getattr(settings, 'PASSWORD_BREACH_CHECK_ENABLED', False):
            return
        count = pwned_count(password)
        if count is not None and count >= self.min_occurrences:
            raise ValidationError(self.message, code='password_pwned')

    def get_help_text(self):
        return _('Mật khẩu không được nằm trong danh sách mật khẩu đã bị lộ.')
