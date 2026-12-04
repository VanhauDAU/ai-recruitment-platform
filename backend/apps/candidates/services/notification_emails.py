"""Render candidate notice emails: subject, plain text and HTML."""

from django.conf import settings
from django.utils.translation import gettext as _

from apps.sitecontent.selectors import email_brand_context, email_sender, render_email

from .notification_events import EVENTS, render_text, switch_enabled

APPLIED_JOBS_PATH = '/tai-khoan/viec-lam-da-ung-tuyen'
EMAIL_SETTINGS_PATH = '/tai-khoan/cai-dat-nhan-email'
MY_CVS_PATH = '/tai-khoan/cv-cua-toi'
JOBS_PATH = '/viec-lam'
SIMILAR_JOBS_LIMIT = 5


def _frontend(path):
    return f'{settings.FRONTEND_URL.rstrip("/")}{path}'


def _application_received_context(notification):
    # Imported here: apps.jobs imports this app's models at module level.
    from apps.jobs.models import Job
    from apps.jobs.selectors import similar_jobs_for_job
    from apps.jobs.services import job_email_card

    job = (
        Job.objects.select_related('company')
        .prefetch_related('job_locations__location__parent')
        .filter(public_id=notification.metadata.get('job_public_id'))
        .first()
    )
    if job is None:
        return {}
    similar_jobs = []
    if switch_enabled(notification.recipient_id, 'similar_jobs_in_application_email'):
        # Computed at send time (Celery), so the list is fresh and applying
        # stays fast.
        similar_jobs = [
            job_email_card(item)
            for item in similar_jobs_for_job(notification.recipient, job, limit=SIMILAR_JOBS_LIMIT)
        ]
    return {
        'job': job_email_card(job),
        'similar_jobs': similar_jobs,
        'subject_context': {'job_title': job.title, 'company_name': job.company.company_name},
    }


EVENT_CONTEXT = {'application_received': _application_received_context}


def _company_card(notification):
    """Logo + tên công ty gửi notice (đã kiểm người đại diện hợp pháp); None nếu không xác định."""
    # Imported here: apps.jobs/apps.employers import this app's models at module level.
    from apps.employers.selectors import email_company_card
    from apps.jobs.models import Job

    metadata = notification.metadata or {}
    company_public_id = metadata.get('company_public_id')
    if not company_public_id and metadata.get('job_public_id'):
        company_public_id = (
            Job.objects.filter(public_id=metadata['job_public_id'])
            .values_list('company__public_id', flat=True)
            .first()
        )
    return email_company_card(company_public_id)


def render_notification_email(notification):
    """Return ``(subject, text, html, from_email, reply_to)`` for one notice."""
    spec = EVENTS[notification.event_type]
    brand = email_brand_context()
    extra = EVENT_CONTEXT.get(spec.email_template, lambda _notification: {})(notification)
    subject = notification.title
    if spec.email_subject and extra.get('subject_context'):
        subject = render_text(spec.email_subject, extra['subject_context'])
    company = _company_card(notification) if spec.from_company else None
    context = {
        'brand': brand,
        'header_label': _('Ứng viên'),
        'preheader': notification.message,
        'company': company,
        'candidate_name': notification.recipient.full_name or notification.recipient.email,
        'title': notification.title,
        'message': notification.message,
        'action_url': _frontend(notification.action_path or APPLIED_JOBS_PATH),
        'action_label': spec.action_label,
        'applied_jobs_url': _frontend(APPLIED_JOBS_PATH),
        'jobs_url': _frontend(JOBS_PATH),
        'my_cvs_url': _frontend(MY_CVS_PATH),
        'email_settings_url': _frontend(EMAIL_SETTINGS_PATH),
        **extra,
    }
    template = f'candidates/email/{spec.email_template}'
    sender = email_sender(company['name'] if company else '')
    return (
        f'{subject} · {brand["site_name"]}',
        render_email(f'{template}.txt', context),
        render_email(f'{template}.html', context),
        sender['from_email'],
        sender['reply_to'],
    )


def render_notification_digest(notifications):
    """Một email gom nhiều thông báo của cùng ứng viên; ProCV đứng tên vì có thể nhiều công ty."""
    brand = email_brand_context()
    recipient = notifications[0].recipient
    title = f'Bạn có {len(notifications)} cập nhật mới về việc ứng tuyển'
    context = {
        'brand': brand,
        'header_label': _('Ứng viên'),
        'preheader': '; '.join(item.title for item in notifications[:3]),
        'candidate_name': recipient.full_name or recipient.email,
        'title': title,
        'items': [
            {
                'title': item.title,
                'message': item.message,
                'url': _frontend(item.action_path or APPLIED_JOBS_PATH),
            }
            for item in notifications
        ],
        'action_url': _frontend(APPLIED_JOBS_PATH),
        'action_label': 'Xem việc làm đã ứng tuyển',
        'email_settings_url': _frontend(EMAIL_SETTINGS_PATH),
    }
    sender = email_sender()
    return (
        f'{title} · {brand["site_name"]}',
        render_email('candidates/email/notification_digest.txt', context),
        render_email('candidates/email/notification_digest.html', context),
        sender['from_email'],
        sender['reply_to'],
    )
