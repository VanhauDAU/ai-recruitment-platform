from celery import shared_task

from common.http.telegram import TelegramDeliveryError

from ..services.registration_telegram import send_registration_to_telegram


@shared_task(bind=True, max_retries=3)
def notify_registration_telegram(self, user_id):
    try:
        return send_registration_to_telegram(user_id)
    except TelegramDeliveryError as error:
        raise self.retry(exc=error, countdown=30 * 2**self.request.retries) from error
