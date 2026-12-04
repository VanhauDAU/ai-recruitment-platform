"""Automatic cleanup of stale candidate applications and its notifications."""

from collections import defaultdict
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext as _
from django.utils.translation import ngettext

from apps.employers.models import EmployerNotification
from apps.employers.selectors import email_company_card
from apps.employers.services import emit_employer_event
from apps.jobs.models import Job
from apps.sitecontent.selectors import business_emails_enabled, email_sender, render_message_email
from common.email import EmailPriority, send_html_email
from common.i18n import recipient_language
from common.portal_paths import employer_app_path

from ..models import Application, ApplicationStatusHistory
from .policy import auto_rejection_email_grace, auto_rejection_min_notice
from .reminders import REMINDER_AUTO_REJECTION, reminder_recipients
from .status import (
    notify_candidate_of_status,
)

# The recruiter is warned this long before; an undo also guarantees it.


def _due_before(moment):
    """Unanswered applications whose automatic rejection falls due before ``moment``.

    Counted from the submission (opening the CV does not restart it); an undo
    near the deadline may push it to ``auto_reject_due_floor``.
    """
    by_delay = Q()
    for days, _label in Job.AUTO_REJECTION_AFTER_DAY_CHOICES:
        by_delay |= Q(
            job__auto_reject_after_days=days, applied_at__lte=moment - timedelta(days=days)
        )
    floor_passed = Q(auto_reject_due_floor__isnull=True) | Q(auto_reject_due_floor__lte=moment)
    return by_delay & floor_passed


def _age_filter(now, *, reminder=False):
    # Replaced submissions are history; only the current one can go stale.
    if reminder:
        return (
            Q(is_current=True) & _due_before(now + auto_rejection_min_notice()) & ~_due_before(now)
        )
    return Q(is_current=True) & _due_before(now)


def _render_candidate_body(application):
    job = application.job
    replacements = {
        '{job_title}': job.title,
        '{company_name}': job.company.company_name,
        '{auto_reject_weeks}': str(job.auto_reject_after_days // 7),
    }
    body = job.auto_rejection_email_body
    for placeholder, value in replacements.items():
        body = body.replace(placeholder, value)
    return body


def send_due_application_reminders(*, now=None, batch_size=200):
    """Báo NTD (chuông) một lần mỗi tin khi hồ sơ bước vào khoảng sắp tự từ chối.

    Email đi trong bản tổng hợp hằng ngày (``reminder_digest``) nếu chuông chưa đọc,
    nên NTD có nhiều tin không nhận nhiều email.
    """
    now = now or timezone.now()
    due = list(
        Application.objects.filter(
            _age_filter(now, reminder=True),
            job__auto_reject_stale_applications=True,
            status__in=Application.UNANSWERED_STATUSES,
            auto_rejection_reminder_sent_at__isnull=True,
        )
        .select_related('job', 'job__posted_by', 'job__company')
        .order_by('job_id', 'applied_at', 'pk')[:batch_size]
    )
    by_job = defaultdict(list)
    for application in due:
        by_job[application.job_id].append(application)

    for applications in by_job.values():
        job = applications[0].job
        count = len(applications)
        application_ids = [application.pk for application in applications]
        with transaction.atomic():
            # Người đăng tin đã rời công ty hay bị khóa thì chuông tới owner (ADR-0043).
            for recipient in reminder_recipients(job):
                with recipient_language(recipient):
                    message = ngettext(
                        '%(count)s hồ sơ vị trí %(job)s sẽ tự động chuyển sang “Không phù hợp” '
                        'nếu bạn chưa đưa ra quyết định.',
                        '%(count)s hồ sơ vị trí %(job)s sẽ tự động chuyển sang “Không phù hợp” '
                        'nếu bạn chưa đưa ra quyết định.',
                        count,
                    ) % {'count': count, 'job': job.title}
                emit_employer_event(
                    recipient=recipient,
                    event_type=EmployerNotification.EventType.APPLICATION_AWAITING_REPLY,
                    dedupe_key=(
                        f'auto-rejection-soon:{min(application_ids)}:{max(application_ids)}'
                    ),
                    message=message,
                    subject_public_id=job.public_id,
                    metadata={'job_public_id': job.public_id, 'reminder': REMINDER_AUTO_REJECTION},
                    action_path=employer_app_path(f'/ho-so-ung-tuyen?job={job.public_id}'),
                )
            Application.objects.filter(
                pk__in=application_ids,
                auto_rejection_reminder_sent_at__isnull=True,
            ).update(auto_rejection_reminder_sent_at=now)
    return len(due)


def reject_due_applications(*, now=None, batch_size=200):
    """Move stale, non-terminal applications to rejected with an auditable history row."""
    now = now or timezone.now()
    ids = list(
        Application.objects.filter(
            _age_filter(now),
            job__auto_reject_stale_applications=True,
            status__in=Application.UNANSWERED_STATUSES,
        )
        .order_by('applied_at', 'pk')
        .values_list('pk', flat=True)[:batch_size]
    )
    rejected = 0
    for application_id in ids:
        with transaction.atomic():
            application = (
                Application.objects.select_for_update(of=('self',))
                .select_related('candidate', 'job', 'job__company', 'job__posted_by')
                .get(pk=application_id)
            )
            if (
                not application.job.auto_reject_stale_applications
                or application.status not in Application.UNANSWERED_STATUSES
                or application.auto_reject_due_at > now
            ):
                continue
            previous_status = application.status
            application.status = Application.Status.REJECTED
            application.rejected_at = now
            application.status_updated_at = now
            application.auto_rejected_at = now
            application.save(
                update_fields=[
                    'status',
                    'rejected_at',
                    'status_updated_at',
                    'auto_rejected_at',
                    'updated_at',
                ]
            )
            # The recruiter reads this history note, so it is in their language.
            with recipient_language(application.job.posted_by):
                note = _('Tự động chuyển sang Không phù hợp do quá hạn xử lý.')
            history = ApplicationStatusHistory.objects.create(
                application=application,
                from_status=previous_status,
                to_status=Application.Status.REJECTED,
                note=note,
            )
            # The in-app notice waits out the same undo window as the email;
            # the per-job email below stays the only email for this path.
            notify_candidate_of_status(
                application,
                history,
                deliver_after=now + auto_rejection_email_grace(),
                send_email=False,
            )
            rejected += 1
    return rejected


def send_due_auto_rejection_emails(*, now=None, batch_size=200):
    """Notify candidates only after the three-day undo window has elapsed."""
    now = now or timezone.now()
    applications = list(
        Application.objects.filter(
            status=Application.Status.REJECTED,
            auto_rejected_at__lte=now - auto_rejection_email_grace(),
            auto_rejection_email_sent_at__isnull=True,
        )
        .select_related('candidate', 'job', 'job__company')
        .order_by('auto_rejected_at', 'pk')[:batch_size]
    )
    sent = 0
    for application in applications:
        body = _render_candidate_body(application)
        recipient = application.contact_email or application.candidate.email
        company = email_company_card(application.job.company.public_id)
        with recipient_language(application.candidate):
            subject = _('Kết quả ứng tuyển vị trí %(job)s') % {'job': application.job.title}
            text, html = render_message_email(
                body,
                title=subject,
                header_label=_('Ứng viên'),
                company=company,
                heading=subject,
                greeting=_('Xin chào %(name)s,')
                % {'name': application.candidate.full_name or recipient},
                paragraphs=body.split('\n\n'),
                action_url=f'{settings.FRONTEND_URL.rstrip("/")}/viec-lam',
                action_label=_('Tìm việc làm phù hợp khác'),
                signoff_name=application.job.company.company_name,
            )
        if business_emails_enabled():
            send_html_email(
                kind='auto_rejection_result',
                priority=EmailPriority.TRANSACTIONAL,
                subject=subject,
                text=text,
                html=html,
                to=recipient,
                **email_sender(company['name'] if company else ''),
            )
        updated = Application.objects.filter(
            pk=application.pk,
            status=Application.Status.REJECTED,
            auto_rejected_at=application.auto_rejected_at,
            auto_rejection_email_sent_at__isnull=True,
        ).update(auto_rejection_email_sent_at=now)
        sent += updated
    return sent


def process_automatic_application_rejections(*, now=None, batch_size=200):
    now = now or timezone.now()
    return {
        'reminded': send_due_application_reminders(now=now, batch_size=batch_size),
        'rejected': reject_due_applications(now=now, batch_size=batch_size),
        'notified': send_due_auto_rejection_emails(now=now, batch_size=batch_size),
    }
