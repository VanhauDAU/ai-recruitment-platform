from celery import shared_task

from common.http.telegram import TelegramDeliveryError

from ..services.notify import send_alert_to_telegram


@shared_task(bind=True, max_retries=5)
def send_security_alert_telegram(self, alert_id, is_new=True):
    try:
        return send_alert_to_telegram(alert_id, is_new=is_new)
    except TelegramDeliveryError as error:
        raise self.retry(exc=error, countdown=min(60 * 2**self.request.retries, 900)) from error
