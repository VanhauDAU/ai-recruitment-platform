"""Celery: gửi yêu cầu xác minh SĐT NTD sang Telegram cho admin duyệt (ADR-0040)."""

from celery import shared_task

from common.http.telegram import TelegramDeliveryError

from ..services import send_phone_review


@shared_task(bind=True, max_retries=3)
def send_employer_phone_review(self, challenge_public_id):
    """Chỉ ID challenge đi qua broker; số điện thoại giải mã trong worker."""

    try:
        challenge = send_phone_review(challenge_public_id)
    except TelegramDeliveryError as error:
        raise self.retry(exc=error, countdown=30 * (2**self.request.retries)) from error
    return {'status': challenge.dispatch_status if challenge else 'ignored'}
