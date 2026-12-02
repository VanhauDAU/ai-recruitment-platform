"""Dọn sự kiện bảo mật quá hạn lưu (beat hằng ngày, queue ``default``)."""

import logging

from celery import shared_task

from .. import services

logger = logging.getLogger(__name__)


@shared_task
def purge_expired_security_events():
    deleted = services.purge_expired_security_events()
    logger.info('Đã xóa %s sự kiện bảo mật quá hạn lưu.', deleted)
    return deleted
