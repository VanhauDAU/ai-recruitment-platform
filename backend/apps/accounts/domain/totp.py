"""TOTP (RFC 6238, HMAC-SHA1, 6 chữ số, bước 30 giây) cho xác thực hai bước của admin.

Viết bằng thư viện chuẩn để không thêm phụ thuộc: tương thích Google Authenticator,
Microsoft Authenticator, 1Password, Bitwarden…
"""

import base64
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote, urlencode

DIGITS = 6
STEP_SECONDS = 30
# Chấp nhận lệch một bước mỗi phía để bù đồng hồ điện thoại chạy sai.
DRIFT_STEPS = 1
BACKUP_CODE_COUNT = 10


def new_secret():
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip('=')


def _key(secret):
    padded = secret.upper() + '=' * (-len(secret) % 8)
    return base64.b32decode(padded)


def code_at(secret, step):
    digest = hmac.new(_key(secret), struct.pack('>Q', step), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    value = struct.unpack('>I', digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(value % 10**DIGITS).zfill(DIGITS)


def current_step(now=None):
    return int((now if now is not None else time.time()) // STEP_SECONDS)


def matching_step(secret, code, *, now=None, after_step=None):
    """Bước khớp với ``code`` trong cửa sổ lệch, bỏ các bước ``<= after_step`` (chống dùng lại)."""
    code = (code or '').strip().replace(' ', '')
    if len(code) != DIGITS or not code.isdigit():
        return None
    center = current_step(now)
    for step in range(center - DRIFT_STEPS, center + DRIFT_STEPS + 1):
        if after_step is not None and step <= after_step:
            continue
        if hmac.compare_digest(code_at(secret, step), code):
            return step
    return None


def provisioning_uri(secret, *, account, issuer):
    label = quote(f'{issuer}:{account}')
    query = urlencode(
        {'secret': secret, 'issuer': issuer, 'digits': DIGITS, 'period': STEP_SECONDS}
    )
    return f'otpauth://totp/{label}?{query}'


def new_backup_codes():
    """Mã dự phòng dạng ``xxxx-xxxx`` (chữ thường + số, bỏ ký tự dễ nhầm)."""
    alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
    return [
        '-'.join(''.join(secrets.choice(alphabet) for _ in range(4)) for _ in range(2))
        for _ in range(BACKUP_CODE_COUNT)
    ]


def normalize_backup_code(code):
    return (code or '').strip().lower().replace(' ', '').replace('-', '')
