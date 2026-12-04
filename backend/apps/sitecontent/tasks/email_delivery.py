"""Cảnh báo hết hạn mức email và dọn nhật ký gửi email quá hạn lưu."""

import logging

from celery import shared_task

from common.http.telegram import TelegramDeliveryError

from ..services.email_delivery import purge_expired_email_deliveries, send_quota_alert_to_telegram

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=5)
def send_email_quota_alert(self):
    try:
        return send_quota_alert_to_telegram()
    except TelegramDeliveryError as error:
        raise self.retry(exc=error, countdown=min(60 * 2**self.request.retries, 900)) from error


@shared_task
def purge_expired_email_delivery_log():
    deleted = purge_expired_email_deliveries()
    logger.info('Đã xóa %s dòng nhật ký gửi email quá hạn lưu.', deleted)
    return deleted
