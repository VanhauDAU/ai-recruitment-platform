import logging

from celery import shared_task
from django.utils import translation

from ..models import InterviewAppointment
from ..services import (
    build_interview_schedule_pdf,
    fail_interview_schedule_pdf,
    finish_interview_schedule_pdf,
    read_pending_interview_schedule_pdf,
)
from ..services import close_application_rounds as _close_rounds
from ..services import close_rounds_of_closed_applications as _close_closed
from ..services import follow_up_unanswered_interviews as _follow_up
from ..services import send_interview_calendar as _send_calendar
from ..services import send_interview_reminders as _send_reminders
from ..services import send_interview_review_requests as _send_review_requests
from ..services import send_unread_message_emails as _send_unread

logger = logging.getLogger(__name__)


@shared_task(name='apps.messaging.tasks.send_unread_message_emails')
def send_unread_message_emails():
    return _send_unread()


@shared_task(name='apps.messaging.tasks.send_interview_reminders')
def send_interview_reminders():
    """Hủy vòng của hồ sơ đã đóng, nhắc giờ phỏng vấn, nhắc/tự hủy lời mời chưa được trả lời,
    rồi mời/nhắc chấm các vòng vừa kết thúc (cùng nhịp 5 phút)."""
    return _close_closed() + _send_reminders() + _follow_up() + _send_review_requests()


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
def send_interview_calendar(interview_id, cancelled=False):
    interview = (
        InterviewAppointment.objects.select_related(
            'conversation__job__posted_by',
            'conversation__company',
            'conversation__candidate',
            'application',
        )
        .filter(pk=interview_id)
        .first()
    )
    if interview is None:
        return 0
    return _send_calendar(interview, cancelled=cancelled)


@shared_task(name='apps.messaging.tasks.render_interview_schedule_pdf')
def render_interview_schedule_pdf(token, language):
    """Render PDF A4 lịch phỏng vấn trong worker Chromium (queue cv-export)."""
    job = read_pending_interview_schedule_pdf(token)
    if not job or 'document' not in job:
        return
    user_id = job['user_id']
    try:
        with translation.override(language):
            pdf = build_interview_schedule_pdf(job['document'])
    except Exception:  # noqa: BLE001 - chỉ trả trạng thái cho phía nhà tuyển dụng
        logger.warning('Interview schedule PDF export failed for user %s.', user_id, exc_info=True)
        fail_interview_schedule_pdf(token, user_id)
        return
    finish_interview_schedule_pdf(token, user_id, pdf, job.get('filename', 'lich-phong-van.pdf'))
