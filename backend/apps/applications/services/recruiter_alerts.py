"""Tell the recruiter a new application arrived: bell notice + email.

The email names the job, not the candidate: personal data stays behind the
workspace, where candidate-data access is checked on every read.

Email is batched per recruiter: the first application is emailed right after
commit; applications arriving within ``new_application_email_cooldown`` wait for
the next sweep and go out together, grouped by job. A bell already read in the
workspace is not emailed.
"""

import logging
from collections import defaultdict
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone
from django.utils.translation import gettext as _
from django.utils.translation import ngettext

from apps.accounts.services import is_account_accessible
from apps.employers.models import EmployerNotification, EmployerNotificationPreference
from apps.employers.services import emit_employer_event
from apps.jobs.models import JobApplicationContact
from apps.sitecontent.selectors import (
    business_emails_enabled,
    email_brand_context,
    email_sender,
    get_bool_setting,
    render_email,
)
from common.email import EmailPriority, send_html_email
from common.i18n import recipient_language
from common.portal_paths import employer_app_path

from ..models import Application
from .policy import new_application_email_cooldown

logger = logging.getLogger(__name__)
EMPLOYER_SETTINGS_PATH = employer_app_path('/thong-bao')
# Chuông cũ hơn khoảng này không email nữa (vd. NTD vừa bật lại email).
NEW_APPLICATION_WINDOW = timedelta(hours=48)
# Giãn cách tối thiểu kể cả khi cấu hình 0: hai lượt chạy sát nhau không gửi trùng.
MIN_COOLDOWN = timedelta(minutes=1)
_LAST_EMAILED = 'recipient__employer_notification_preference__new_application_emailed_at'


def _workspace_path(application):
    return employer_app_path(
        f'/ho-so-ung-tuyen?job={application.job.public_id}&application={application.public_id}'
    )


def alert_recruiter_of_withdrawal(application):
    """Tell the posting recruiter, in the bell only, that a candidate withdrew."""
    recruiter = application.job.posted_by
    if recruiter is None:
        return
    with recipient_language(recruiter):
        emit_employer_event(
            recipient=recruiter,
            event_type=EmployerNotification.EventType.APPLICATION_WITHDRAWN,
            dedupe_key=f'application-withdrawn:{application.public_id}',
            message=_('Một ứng viên đã rút hồ sơ khỏi vị trí %(job)s.')
            % {'job': application.job.title},
            subject_public_id=application.public_id,
            metadata={'application_public_id': application.public_id},
            action_path=_workspace_path(application),
        )


def alert_recruiter_of_application(application):
    """Run inside the application's transaction; the email waits for commit."""
    recruiter = application.job.posted_by
    if recruiter is None:
        return
    with recipient_language(recruiter):
        emit_employer_event(
            recipient=recruiter,
            event_type=EmployerNotification.EventType.APPLICATION_RECEIVED,
            dedupe_key=f'application-received:{application.public_id}',
            message=_('Có hồ sơ mới cho vị trí %(job)s.') % {'job': application.job.title},
            subject_public_id=application.public_id,
            metadata={'application_public_id': application.public_id},
            action_path=_workspace_path(application),
        )
    recruiter_id = recruiter.pk

    def enqueue():
        # Imported here: tasks depend on services, not the other way round.
        from ..tasks import send_new_application_emails

        try:
            send_new_application_emails.delay(recruiter_id)
        except Exception:  # noqa: BLE001 - the bell exists and the sweep emails it later
            logger.exception('Unable to enqueue new-application email for %s.', recruiter_id)

    transaction.on_commit(enqueue)


def _recipients(job):
    try:
        emails = [item.email for item in job.application_contact.emails.all()]
    except JobApplicationContact.DoesNotExist:
        emails = []
    return list(dict.fromkeys(emails or [job.posted_by.email]))


def send_new_application_emails(recruiter_id=None, *, now=None, batch_size=200):
    """Email hồ sơ mới chưa báo, mỗi NTD một email gom theo tin; trả số email đã gửi.

    ``recruiter_id``: chỉ xét một NTD (task ngay sau khi nộp); để trống là lượt quét
    định kỳ. NTD vừa nhận email trong khoảng giãn cách thì để lại cho lượt sau.
    """
    if not (business_emails_enabled() and get_bool_setting('email_notify_new_application', True)):
        return 0
    now = now or timezone.now()
    cooldown = max(new_application_email_cooldown(), MIN_COOLDOWN)
    bells = (
        EmployerNotification.objects.filter(
            event_type=EmployerNotification.EventType.APPLICATION_RECEIVED,
            read_at__isnull=True,
            created_at__gt=now - NEW_APPLICATION_WINDOW,
            created_at__lte=now,
        )
        .filter(
            Q(**{f'{_LAST_EMAILED}__isnull': True})
            | Q(**{f'{_LAST_EMAILED}__lte': now - cooldown, 'created_at__gt': F(_LAST_EMAILED)})
        )
        .exclude(recipient__employer_notification_preference__new_application_email=False)
    )
    if recruiter_id is not None:
        bells = bells.filter(recipient_id=recruiter_id)
    pending = defaultdict(set)
    for owner_id, public_id in bells.order_by('recipient_id').values_list(
        'recipient_id', 'metadata__application_public_id'
    ):
        if len(pending) >= batch_size and owner_id not in pending:
            break
        pending[owner_id].add(public_id)
    claimed = _claim(pending, now, cooldown) if pending else set()
    if not claimed:
        return 0
    owner_of = {key: pk for pk in claimed for key in pending[pk]}
    jobs = defaultdict(lambda: defaultdict(list))
    for application in (
        Application.objects.filter(public_id__in=owner_of)
        .exclude(status=Application.Status.WITHDRAWN)
        .select_related('job__company', 'job__posted_by')
        .prefetch_related('job__application_contact__emails')
        .order_by('applied_at')
    ):
        jobs[owner_of[application.public_id]][application.job].append(application)
    # Nhận diện và người gửi không theo ngôn ngữ: đọc một lần cho cả lượt.
    brand, sender = email_brand_context(), email_sender()
    sent = 0
    for recruiter in get_user_model().objects.filter(pk__in=jobs).order_by('pk'):
        if is_account_accessible(recruiter):
            with recipient_language(recruiter):
                sent += _send_to_contacts(jobs[recruiter.pk], brand=brand, sender=sender)
    return sent


def _claim(recipient_ids, now, cooldown):
    """Đóng dấu NTD ngoài khoảng giãn cách; trả những người lượt này được gửi.

    Cập nhật có điều kiện: hai lượt chạy cùng lúc thì chỉ một lượt nhận được NTD.
    Đóng dấu trước khi gửi: lỗi giữa chừng thì thà thiếu một email còn hơn gửi trùng.
    """
    preferences = EmployerNotificationPreference.objects
    preferences.bulk_create(
        [EmployerNotificationPreference(recipient_id=pk) for pk in recipient_ids],
        ignore_conflicts=True,
    )
    preferences.filter(
        Q(new_application_emailed_at__isnull=True)
        | Q(new_application_emailed_at__lte=now - cooldown),
        recipient_id__in=recipient_ids,
    ).update(new_application_emailed_at=now, updated_at=now)
    return set(
        preferences.filter(
            recipient_id__in=recipient_ids, new_application_emailed_at=now
        ).values_list('recipient_id', flat=True)
    )


def _send_to_contacts(jobs, *, brand, sender):
    """Mỗi địa chỉ nhận hồ sơ một email, gồm các tin của địa chỉ đó."""
    by_address = defaultdict(dict)
    for job, applications in jobs.items():
        for address in _recipients(job):
            by_address[address][job] = applications
    sent = 0
    for address, items in by_address.items():
        only = next(iter(items.values())) if len(items) == 1 else []
        if len(only) == 1:
            kind, (subject, text, html) = 'new_application', _render_one(only[0], brand)
        else:
            kind, (subject, text, html) = 'new_application_digest', _render_digest(items, brand)
        try:
            sent += send_html_email(
                kind=kind,
                priority=EmailPriority.TRANSACTIONAL,
                subject=subject,
                text=text,
                html=html,
                to=address,
                **sender,
            )
        except Exception:  # noqa: BLE001 - one bad address must not stop the batch
            logger.exception('New-application email to a job contact failed.')
    return sent


def _base_context(brand, company_name):
    base = settings.EMPLOYER_FRONTEND_URL.rstrip('/')
    return {
        'brand': brand,
        'site_name': brand['site_name'],
        'company_name': company_name,
        'home_url': f'{base}{employer_app_path("/tong-quan")}',
        'header_label': _('Nhà tuyển dụng'),
        'email_settings_url': f'{base}{EMPLOYER_SETTINGS_PATH}',
    }


def _render(template, context):
    return (
        f'{context["title"]} · {context["site_name"]}',
        render_email(f'applications/email/{template}.txt', context),
        render_email(f'applications/email/{template}.html', context),
    )


def _render_one(application, brand):
    job = application.job
    base = settings.EMPLOYER_FRONTEND_URL.rstrip('/')
    context = {
        **_base_context(brand, job.company.company_name),
        'title': _('Có hồ sơ ứng tuyển mới cho vị trí %(job)s') % {'job': job.title},
        'job_title': job.title,
        'applied_at': application.applied_at,
        'applied_at_text': timezone.localtime(application.applied_at).strftime('%H:%M %d/%m/%Y'),
        'application_count': job.application_count,
        'action_url': f'{base}{_workspace_path(application)}',
    }
    return _render('new_application', context)


def _render_digest(jobs, brand):
    base = settings.EMPLOYER_FRONTEND_URL.rstrip('/')
    total = sum(len(applications) for applications in jobs.values())
    rows = [
        {
            'title': job.title,
            'line': ngettext('%(count)s hồ sơ mới', '%(count)s hồ sơ mới', len(applications))
            % {'count': len(applications)},
            'url': f'{base}{employer_app_path(f"/ho-so-ung-tuyen?job={job.public_id}")}',
        }
        for job, applications in sorted(
            jobs.items(), key=lambda item: (-len(item[1]), item[0].title)
        )
    ]
    title = ngettext(
        'Bạn có %(count)s hồ sơ ứng tuyển mới',
        'Bạn có %(count)s hồ sơ ứng tuyển mới',
        total,
    ) % {'count': total}
    context = {
        **_base_context(brand, next(iter(jobs)).company.company_name),
        'title': title,
        'preheader': title,
        'jobs': rows,
        'action_url': f'{base}{employer_app_path("/ho-so-ung-tuyen")}',
    }
    return _render('new_application_digest', context)
