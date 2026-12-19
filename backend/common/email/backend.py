"""Generic HTML email transport with no business-app dependencies."""

import logging
from email.utils import parseaddr

from django.conf import settings
from django.core.mail import EmailMultiAlternatives

from .delivery import (
    PROVIDER_QUOTA,
    RESERVED_DOMAIN,
    EmailPriority,
    EmailStatus,
    delivery_hooks,
    error_summary,
    is_quota_error,
)

logger = logging.getLogger(__name__)

RESERVED_TLDS = frozenset({'local', 'test', 'example', 'invalid', 'localhost'})
RESERVED_DOMAINS = frozenset({'example.com', 'example.net', 'example.org'})


def is_undeliverable_address(email):
    """True khi địa chỉ thuộc tên miền dành riêng hoặc tên miền cấu hình chặn gửi
    (``EMAIL_SUPPRESSED_DOMAINS``, vd hộp thư tài khoản mô phỏng): gửi tới chỉ tốn hạn mức."""
    domain = recipient_domain(email)
    if not domain:
        return False
    if domain.rpartition('.')[2] in RESERVED_TLDS:
        return True
    suppressed = (*RESERVED_DOMAINS, *getattr(settings, 'EMAIL_SUPPRESSED_DOMAINS', ()))
    return any(domain == item or domain.endswith(f'.{item}') for item in suppressed)


def recipient_domain(email):
    return parseaddr(email or '')[1].rpartition('@')[2].strip().rstrip('.').lower()


def _record(kind, priority, to, status, error=''):
    record = delivery_hooks().record
    if record is not None:
        record(
            kind=kind,
            priority=priority,
            recipient=to,
            status=status,
            error=str(error)[:500],
        )


def send_html_email(
    *,
    kind,
    priority,
    subject,
    text,
    html,
    to,
    from_email=None,
    reply_to=None,
    headers=None,
    attachments=None,
):
    """Gửi email HTML; ``True`` khi đã gửi, ``False`` khi không gửi lần này.

    ``kind``: loại email (mã ngắn, vd ``password_reset``) để thống kê;
    ``priority``: một trong ``EmailPriority.ALL``. Trả ``False`` khi người nhận
    không định tuyến được, khi ngân sách ngày không còn chỗ cho mức ưu tiên này,
    hoặc khi nhà cung cấp báo hết hạn mức (không retry ngay: thử lại chỉ tốn
    thêm lượt bị từ chối). Lỗi gửi khác vẫn được raise như trước.

    ``attachments``: các bộ ``(tên tệp, nội dung, MIME)``, vd lịch .ics.
    """
    if priority not in EmailPriority.ALL:
        raise ValueError(f'Unknown email priority: {priority!r}')
    if getattr(settings, 'EMAIL_SKIP_RESERVED_DOMAINS', True) and is_undeliverable_address(to):
        logger.info('Skipped email to reserved, unroutable domain @%s', to.rpartition('@')[2])
        _record(kind, priority, to, EmailStatus.SKIPPED, RESERVED_DOMAIN)
        return False
    admit = delivery_hooks().admit
    reason = admit(kind, priority) if admit is not None else None
    if reason:
        logger.info('Deferred %s email (%s): %s', kind, priority, reason)
        _record(kind, priority, to, EmailStatus.DEFERRED, reason)
        return False
    message = EmailMultiAlternatives(
        subject=subject,
        body=text,
        from_email=from_email or settings.DEFAULT_FROM_EMAIL,
        to=[to],
        reply_to=[reply_to] if reply_to else None,
        headers=headers,
    )
    message.attach_alternative(html, 'text/html')
    for attachment in attachments or ():
        message.attach(*attachment)
    try:
        message.send(fail_silently=False)
    except Exception as error:
        if is_quota_error(error):
            logger.warning('Email provider quota exhausted; %s email not sent.', kind)
            _record(
                kind, priority, to, EmailStatus.FAILED, f'{PROVIDER_QUOTA}: {error_summary(error)}'
            )
            quota_exhausted = delivery_hooks().quota_exhausted
            if quota_exhausted is not None:
                quota_exhausted()
            return False
        _record(kind, priority, to, EmailStatus.FAILED, error_summary(error))
        raise
    _record(kind, priority, to, EmailStatus.SENT)
    return True
