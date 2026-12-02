"""Kênh phát sự kiện bảo mật dùng chung (ADR-0037).

Nơi phát (xác thực, throttle, exception handler…) không biết ai lưu sự kiện:
``apps.security`` nghe signal này và ghi ``SecurityEvent``. Nhờ vậy ``common``
và ``apps.accounts`` không phụ thuộc ngược vào ``apps.security``.

Ghi sự kiện không bao giờ được làm hỏng request chính: lỗi của receiver chỉ
được log lại.
"""

import logging

from django.dispatch import Signal

logger = logging.getLogger(__name__)

# kwargs: kind, request, user, identifier, portal, metadata
security_event = Signal()


def emit_security_event(
    kind, *, request=None, user=None, identifier='', portal='', metadata=None, sender=None
):
    for receiver, result in security_event.send_robust(
        sender=sender,
        kind=kind,
        request=request,
        user=user,
        identifier=identifier or '',
        portal=portal or '',
        metadata=metadata or {},
    ):
        if isinstance(result, Exception):
            logger.error(
                'security_event receiver failed',
                exc_info=(type(result), result, result.__traceback__),
                extra={'kind': kind, 'receiver': getattr(receiver, '__qualname__', '')},
            )
