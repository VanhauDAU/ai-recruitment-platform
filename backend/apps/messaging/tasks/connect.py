from celery import shared_task

from ..models import InterviewAppointment
from ..services import send_interview_calendar as _send_calendar
from ..services import send_interview_reminders as _send_reminders
from ..services import send_interview_review_requests as _send_review_requests
from ..services import send_unread_message_emails as _send_unread


@shared_task(name='apps.messaging.tasks.send_unread_message_emails')
def send_unread_message_emails():
    return _send_unread()


@shared_task(name='apps.messaging.tasks.send_interview_reminders')
def send_interview_reminders():
    """Nhắc giờ phỏng vấn, rồi mời/nhắc chấm các vòng vừa kết thúc (cùng nhịp 5 phút)."""
    return _send_reminders() + _send_review_requests()


@shared_task(
    name='apps.messaging.tasks.send_interview_calendar',
    autoretry_for=(OSError,),
    retry_backoff=True,
    max_retries=3,
)
def send_interview_calendar(interview_id, cancelled=False, recipient_ids=None):
    interview = (
        InterviewAppointment.objects.select_related(
            'conversation__job__posted_by',
            'conversation__company',
            'conversation__candidate',
            'application',
        )
        .prefetch_related('interviewers')
        .filter(pk=interview_id)
        .first()
    )
    if interview is None:
        return 0
    return _send_calendar(interview, cancelled=cancelled, recipient_ids=recipient_ids)
