from celery import shared_task

from ..services import send_review_link_email as send


@shared_task(
    name='apps.applications.tasks.send_review_link_email',
    autoretry_for=(OSError,),
    retry_backoff=True,
    max_retries=3,
)
def send_review_link_email(link_id, kind='invited'):
    return send(link_id, kind=kind)
