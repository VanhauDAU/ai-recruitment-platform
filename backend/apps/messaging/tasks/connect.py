from celery import shared_task

from ..models import InterviewAppointment
from ..services import close_application_rounds as _close_rounds
from ..services import close_rounds_of_closed_applications as _close_closed
from ..services import send_interview_calendar as _send_calendar
from ..services import send_interview_reminders as _send_reminders
from ..services import send_interview_review_requests as _send_review_requests
from ..services import send_unread_message_emails as _send_unread


@shared_task(name='apps.messaging.tasks.send_unread_message_emails')
def send_unread_message_emails():
    return _send_unread()


@shared_task(name='apps.messaging.tasks.send_interview_reminders')
def send_interview_reminders():
    """Hủy vòng của hồ sơ đã đóng, nhắc giờ phỏng vấn, rồi mời/nhắc chấm các vòng vừa kết
    thúc (cùng nhịp 5 phút)."""
    return _close_closed() + _send_reminders() + _send_review_requests()


@shared_task(name='apps.messaging.tasks.close_application_rounds')
def close_application_rounds(application_id):
    """Hủy vòng chưa diễn ra của một hồ sơ vừa rút hoặc vừa có kết quả (sau cửa sổ hoàn tác)."""
    return _close_rounds(application_id)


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
