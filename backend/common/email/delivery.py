"""Hook quan sát và kiểm soát hạn mức cho ``send_html_email``, không biết domain.

``common`` chỉ định nghĩa ưu tiên, trạng thái và chỗ cắm; app hạ tầng
(``apps.sitecontent``) đăng ký hàm chấp nhận gửi (ngân sách ngày), hàm ghi nhật
ký và hàm xử lý khi nhà cung cấp báo hết hạn mức.
"""

import re
import smtplib
from collections.abc import Callable
from contextlib import contextmanager
from dataclasses import dataclass


class EmailPriority:
    """Mức ưu tiên khi ngân sách email trong ngày cạn dần."""

    # OTP, đặt lại mật khẩu, xác thực email, cảnh báo bảo mật: luôn gửi.
    CRITICAL = 'critical'
    # Lịch phỏng vấn, mời đánh giá, kết quả hồ sơ: chặn khi gần cạn.
    TRANSACTIONAL = 'transactional'
    # Nhắc, gợi ý việc làm, báo cáo định kỳ: hoãn sớm nhất.
    BULK = 'bulk'
    ALL = (CRITICAL, TRANSACTIONAL, BULK)


class EmailStatus:
    SENT = 'sent'
    # Không gửi vì địa chỉ không định tuyến được (tên miền dành riêng).
    SKIPPED = 'skipped'
    # Không gửi lần này để giữ hạn mức cho email quan trọng hơn.
    DEFERRED = 'deferred'
    FAILED = 'failed'
    ALL = (SENT, SKIPPED, DEFERRED, FAILED)


# Mã lỗi ghi vào nhật ký (tiền tố của cột ``error``).
RESERVED_DOMAIN = 'reserved_domain'
PROVIDER_QUOTA = 'provider_quota'

# Mã SMTP nhà cung cấp dùng khi từ chối vì hạn mức (Resend: "550 ... daily email
# sending quota"); chỉ coi là hết hạn mức khi thông báo có chữ "quota".
_QUOTA_SMTP_CODES = frozenset({421, 450, 451, 452, 550, 552, 554})


def _smtp_replies(error):
    """``[(mã, thông báo)]`` của lỗi SMTP; rỗng với lỗi khác."""
    if isinstance(error, smtplib.SMTPRecipientsRefused):
        replies = error.recipients.values()
    elif isinstance(error, smtplib.SMTPResponseException):
        replies = [(error.smtp_code, error.smtp_error)]
    else:
        replies = []
    return [
        (code, message.decode(errors='replace') if isinstance(message, bytes) else str(message))
        for code, message in replies
    ]


_ADDRESS = re.compile(r'[^\s<>()\[\]{}\'",;:]+@')


def error_summary(error):
    """Mô tả lỗi gửi để lưu nhật ký: mã + thông báo SMTP, đã che địa chỉ email."""
    replies = _smtp_replies(error)
    if replies:
        text = '; '.join(f'{code} {message}' for code, message in replies)
    else:
        text = f'{type(error).__name__}: {error}'
    return _ADDRESS.sub('***@', text)[:500]


def is_quota_error(error):
    """True khi lỗi gửi là nhà cung cấp từ chối vì đã dùng hết hạn mức."""
    return any(
        code in _QUOTA_SMTP_CODES and 'quota' in message.lower()
        for code, message in _smtp_replies(error)
    )


@dataclass(frozen=True)
class DeliveryHooks:
    """``admit(kind, priority)`` trả lý do hoãn (chuỗi) hoặc ``None`` để gửi;
    ``record(kind=, priority=, recipient=, status=, error=)`` ghi nhật ký;
    ``quota_exhausted()`` chạy khi nhà cung cấp báo hết hạn mức."""

    admit: Callable[[str, str], str | None] | None = None
    record: Callable[..., None] | None = None
    quota_exhausted: Callable[[], None] | None = None


_hooks = DeliveryHooks()


def register_delivery_hooks(hooks):
    """Thay bộ hook hiện tại, trả bộ cũ (để test khôi phục)."""
    global _hooks
    previous, _hooks = _hooks, hooks
    return previous


def delivery_hooks():
    return _hooks


@contextmanager
def use_delivery_hooks(hooks):
    previous = register_delivery_hooks(hooks)
    try:
        yield
    finally:
        register_delivery_hooks(previous)
