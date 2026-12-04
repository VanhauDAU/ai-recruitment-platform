from celery import shared_task

from ..services import send_new_application_emails as send


@shared_task(name='apps.applications.tasks.send_new_application_emails')
def send_new_application_emails(recruiter_id=None):
    """Sau khi nộp: chỉ NTD đó; beat: quét mọi NTD còn hồ sơ chưa báo."""
    return send(recruiter_id)
