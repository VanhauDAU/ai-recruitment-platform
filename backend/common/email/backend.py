"""Generic HTML email transport with no business-app dependencies."""

import logging
from email.utils import parseaddr

from django.conf import settings
from django.core.mail import EmailMultiAlternatives

logger = logging.getLogger(__name__)

# Tên miền dành riêng, không bao giờ định tuyến được (RFC 2606, RFC 6761, RFC 6762).
RESERVED_TLDS = frozenset({'local', 'test', 'example', 'invalid', 'localhost'})
RESERVED_DOMAINS = frozenset({'example.com', 'example.net', 'example.org'})


def is_undeliverable_address(email):
    """True khi địa chỉ thuộc tên miền dành riêng: gửi tới chỉ tốn hạn mức và bị dội lại."""
    domain = parseaddr(email or '')[1].rpartition('@')[2].strip().rstrip('.').lower()
    if not domain:
        return False
    if domain.rpartition('.')[2] in RESERVED_TLDS:
        return True
    return any(domain == item or domain.endswith(f'.{item}') for item in RESERVED_DOMAINS)


def send_html_email(
    *, subject, text, html, to, from_email=None, reply_to=None, headers=None, attachments=None
):
    """Gửi email HTML; trả ``False`` khi bỏ qua người nhận không định tuyến được, ``True`` khi đã gửi.

    ``attachments``: các bộ ``(tên tệp, nội dung, MIME)``, vd lịch .ics.
    """
    if getattr(settings, 'EMAIL_SKIP_RESERVED_DOMAINS', True) and is_undeliverable_address(to):
        logger.info('Skipped email to reserved, unroutable domain @%s', to.rpartition('@')[2])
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
    message.send(fail_silently=False)
    return True
