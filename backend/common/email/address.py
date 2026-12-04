"""Kiểm tra email người nhận do người dùng gõ tay trước khi gửi thư (vd người chấm)."""

import re

from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.utils.translation import gettext as _

COMMON_DOMAINS = (
    'gmail.com',
    'googlemail.com',
    'yahoo.com',
    'yahoo.com.vn',
    'outlook.com',
    'outlook.com.vn',
    'hotmail.com',
    'icloud.com',
    'live.com',
    'proton.me',
    'protonmail.com',
)
OTHER_REAL_DOMAINS = frozenset(
    (
        'mail.com',
        'ymail.com',
        'me.com',
        'mac.com',
        'msn.com',
        'aol.com',
        'gmx.com',
        'zoho.com',
        'yandex.com',
        'qq.com',
        '163.com',
        'hotmail.com.vn',
        'live.com.vn',
    )
)
_DOMAIN_LABEL = re.compile(r'^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$')
_TLD = re.compile(r'^[a-z]{2,24}$')


def _distance(a, b):
    """Khoảng cách sửa chữ (có hoán vị kề nhau) giữa hai chuỗi ngắn."""
    rows = [[i, *([0] * len(b))] for i in range(len(a) + 1)]
    rows[0] = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            rows[i][j] = min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                rows[i][j] = min(rows[i][j], rows[i - 2][j - 2] + 1)
    return rows[len(a)][len(b)]


def suggested_domain(domain):
    """Đuôi phổ biến gần giống ``domain`` (gõ nhầm 1–2 chữ), hoặc ''."""
    if domain in COMMON_DOMAINS or domain in OTHER_REAL_DOMAINS:
        return ''
    best = min(COMMON_DOMAINS, key=lambda item: _distance(domain, item))
    limit = 2 if len(best) > 8 else 1
    return best if _distance(domain, best) <= limit else ''


def clean_recipient_email(value):
    """Email gõ tay đã chuẩn hóa (chữ thường); ``ValidationError`` khi sai cấu trúc hay gõ nhầm
    đuôi phổ biến, để không gửi thư và không lưu một địa chỉ hỏng."""
    email = (value or '').strip().lower()
    try:
        validate_email(email)
    except ValidationError as error:
        raise ValidationError(_('Email không đúng định dạng.')) from error
    local, _at, domain = email.rpartition('@')
    labels = domain.split('.')
    if (
        len(local) > 64
        or local.startswith('.')
        or local.endswith('.')
        or '..' in local
        or len(labels) < 2
        or not _TLD.match(labels[-1])
        or not all(_DOMAIN_LABEL.match(label) for label in labels)
    ):
        raise ValidationError(_('Email không đúng định dạng.'))
    if suggestion := suggested_domain(domain):
        raise ValidationError(
            _('Đuôi email có vẻ gõ nhầm, có phải %(email)s?') % {'email': f'{local}@{suggestion}'}
        )
    return email
