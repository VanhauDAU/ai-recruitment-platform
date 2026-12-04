from celery import shared_task

from ..services import send_interview_decision_reminders as send_decision_reminders
from ..services import send_recruiter_reminder_digests as send_digests
from ..services import send_unanswered_application_reminders as send_reminders


@shared_task(name='apps.applications.tasks.send_unanswered_application_reminders')
def send_unanswered_application_reminders():
    return send_reminders()


@shared_task(name='apps.applications.tasks.send_interview_decision_reminders')
def send_interview_decision_reminders():
    return send_decision_reminders()


@shared_task(name='apps.applications.tasks.send_recruiter_reminder_digests')
def send_recruiter_reminder_digests():
    return send_digests()
