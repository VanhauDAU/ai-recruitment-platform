"""Candidate notification writer, scheduler and email outbox.

The domain that causes an event (applications) owns *when* and *why* a notice
is sent; this module owns *what the candidate sees* and *how it is delivered*.
It never imports the producing app: producers pass opaque keys and the few
display values a template needs.
"""

from __future__ import annotations

import logging
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from apps.accounts.services import is_account_accessible
from apps.realtime.services import push_to_user
from apps.sitecontent.selectors import business_emails_enabled, retention_days
from common.email import EmailPriority, send_html_email
from common.metrics import record_metric
from common.outbox import MAX_DELIVERY_ATTEMPTS, is_sending_fresh, stale_sending_before

from ..models import CandidateNotification
from .notification_emails import APPLIED_JOBS_PATH, render_notification_email
from .notification_events import EVENTS, render_text, switch_enabled

logger = logging.getLogger(__name__)

SAFE_METADATA_KEYS = {'application_public_id', 'company_public_id', 'job_public_id'}
# Notices due sooner than this get their own timed release (the undo window);
# later ones (auto-rejection grace, days) are left to the beat dispatcher,
# which also catches any timed release that was lost.
PRECISE_RELEASE_MAX_DELAY = timedelta(minutes=10)

Status = CandidateNotification.EmailStatus


def _undelivered():
    return Q(delivered_at__isnull=True, cancelled_at__isnull=True)


@transaction.atomic
def emit_candidate_notification(
    *,
    recipient,
    event_type,
    dedupe_key,
    context,
    supersede_key='',
    deliver_after=None,
    send_email=True,
    metadata=None,
    action_path=APPLIED_JOBS_PATH,
):
    """Idempotently schedule one notice inside the caller's transaction.

    ``supersede_key`` groups notices where only the latest still matters (the
    recruiter's current decision on one application): scheduling a new one
    cancels the older notices of the group that the candidate has not seen.
    Nothing is enqueued here; the dispatcher releases due rows, so a rolled
    back caller can never leak a notice.
    """
    if event_type not in EVENTS:
        raise ValueError('CANDIDATE_EVENT_TYPE_UNSUPPORTED')
    dedupe_key = str(dedupe_key).strip()[:160]
    if not dedupe_key:
        raise ValueError('CANDIDATE_EVENT_DEDUPE_REQUIRED')
    now = timezone.now()
    if supersede_key:
        CandidateNotification.objects.filter(
            _undelivered(), recipient=recipient, supersede_key=supersede_key
        ).exclude(dedupe_key=dedupe_key).update(
            cancelled_at=now,
            cancel_reason=CandidateNotification.CancelReason.SUPERSEDED,
        )
    spec = EVENTS[event_type]
    notification, created = CandidateNotification.objects.get_or_create(
        recipient=recipient,
        dedupe_key=dedupe_key,
        defaults={
            'event_type': event_type,
            'supersede_key': supersede_key[:160],
            'title': render_text(spec.title, context)[:180],
            'message': render_text(spec.message, context),
            'action_path': action_path,
            # The website switch is read now; the email switch at send time.
            'show_in_inbox': switch_enabled(recipient.pk, spec.web_switch),
            'metadata': {
                key: str(value)[:100]
                for key, value in (metadata or {}).items()
                if key in SAFE_METADATA_KEYS and value
            },
            'deliver_after': deliver_after or now,
            'email_status': Status.PENDING if send_email else Status.SKIPPED,
        },
    )
    record_metric(
        'candidate_notification_event',
        event=event_type,
        status='created' if created else 'deduplicated',
    )
    if created:
        _schedule_release(notification.pk, notification.deliver_after)
    return notification


def _schedule_release(notification_id, deliver_after):
    """After commit, release this notice the moment its undo window ends."""
    delay = deliver_after - timezone.now()
    if delay > PRECISE_RELEASE_MAX_DELAY:
        return

    def enqueue():
        # Imported here: tasks depend on services, not the other way round.
        from ..tasks import release_candidate_notification

        try:
            release_candidate_notification.apply_async(
                args=[notification_id], countdown=max(delay.total_seconds(), 0)
            )
        except Exception:  # noqa: BLE001 - the beat dispatcher still releases it
            logger.warning('Unable to schedule candidate notice %s.', notification_id)

    transaction.on_commit(enqueue)


def _pushed_event(notification):
    """The socket payload: what the bell shows, nothing the REST list does not."""
    return {
        'type': 'notification.created',
        'scope': 'candidate',
        'notification': {
            'public_id': notification.public_id,
            'event_type': notification.event_type,
            'title': notification.title,
            'action_path': notification.action_path,
        },
    }


def _push_released(ids, released_at):
    """Push only the rows this call released and the candidate shows on the website."""
    released = CandidateNotification.objects.filter(
        pk__in=ids, delivered_at=released_at, show_in_inbox=True
    ).only('pk', 'public_id', 'recipient_id', 'event_type', 'title', 'action_path')
    for notification in released:
        push_to_user(notification.recipient_id, _pushed_event(notification))


def cancel_candidate_notification(*, recipient_id, dedupe_key):
    """Withdraw a notice the candidate has not received; False once released."""
    updated = CandidateNotification.objects.filter(
        _undelivered(), recipient_id=recipient_id, dedupe_key=dedupe_key
    ).update(
        cancelled_at=timezone.now(),
        cancel_reason=CandidateNotification.CancelReason.UNDONE,
    )
    return updated == 1


def restore_superseded_candidate_notification(*, recipient_id, dedupe_key, deliver_after):
    """Reschedule a notice that an undone, newer notice had replaced."""
    notices = CandidateNotification.objects.filter(
        recipient_id=recipient_id,
        dedupe_key=dedupe_key,
        delivered_at__isnull=True,
        cancel_reason=CandidateNotification.CancelReason.SUPERSEDED,
    )
    notification_id = notices.values_list('pk', flat=True).first()
    if notification_id is None or not notices.filter(pk=notification_id).update(
        cancelled_at=None, cancel_reason='', deliver_after=deliver_after
    ):
        return False
    _schedule_release(notification_id, deliver_after)
    return True


def release_due_candidate_notifications(*, now=None, batch_size=500):
    """Make due notices visible; the WHERE re-check loses cleanly to an undo."""
    now = now or timezone.now()
    due_ids = list(
        CandidateNotification.objects.filter(_undelivered(), deliver_after__lte=now)
        .order_by('deliver_after', 'pk')
        .values_list('pk', flat=True)[:batch_size]
    )
    if not due_ids:
        return 0
    released = CandidateNotification.objects.filter(_undelivered(), pk__in=due_ids).update(
        delivered_at=now
    )
    if released:
        _push_released(due_ids, now)
    return released


def release_candidate_notification(notification_id, *, now=None):
    """Timed release of one notice; False when it was undone, superseded or early.

    Same conditional UPDATE as the dispatcher, so an undo that commits first
    always wins and a notice is never released twice.
    """
    now = now or timezone.now()
    released = CandidateNotification.objects.filter(
        _undelivered(), pk=notification_id, deliver_after__lte=now
    ).update(delivered_at=now)
    if released:
        _push_released([notification_id], now)
    return released == 1


def pending_candidate_notification_email_ids(*, now=None, limit=100):
    now = now or timezone.now()
    return list(
        CandidateNotification.objects.filter(delivered_at__isnull=False)
        .filter(
            Q(email_status=Status.PENDING)
            | Q(email_status=Status.SENDING, email_started_at__lt=stale_sending_before(now))
        )
        .order_by('delivered_at', 'pk')
        .values_list('pk', flat=True)[:limit]
    )


def _email_skip_reason(notification):
    recipient = notification.recipient
    if not recipient.email:
        return 'no_email'
    if not recipient.email_verified:
        return 'email_unverified'
    if not is_account_accessible(recipient):
        return 'account_restricted'
    if not business_emails_enabled():
        return 'site_disabled'
    # Re-read at send time: the candidate may have changed it since the event.
    if not switch_enabled(recipient.pk, EVENTS[notification.event_type].email_switch):
        return 'preference_disabled'
    return ''


def deliver_candidate_notification_email(notification_id):
    """Send one released notice by email exactly once; returns the email status.

    Preferences and account state are re-read right before sending because the
    candidate may change them between the event and the delivery. A failure is
    stored back as PENDING so the next dispatcher tick retries it.
    """
    now = timezone.now()
    with transaction.atomic():
        notification = (
            CandidateNotification.objects.select_for_update(of=('self',))
            .select_related('recipient')
            .filter(pk=notification_id, delivered_at__isnull=False)
            .first()
        )
        if notification is None or notification.email_status in {
            Status.SENT,
            Status.SKIPPED,
            Status.FAILED,
        }:
            return None
        if notification.email_status == Status.SENDING and is_sending_fresh(
            notification.email_started_at, now
        ):
            return None
        skip_reason = _email_skip_reason(notification)
        if skip_reason:
            notification.email_status = Status.SKIPPED
            notification.save(update_fields=['email_status'])
            record_metric('candidate_notification_email', status=Status.SKIPPED, reason=skip_reason)
            return Status.SKIPPED
        notification.email_status = Status.SENDING
        notification.email_started_at = now
        notification.email_attempts += 1
        notification.save(update_fields=['email_status', 'email_started_at', 'email_attempts'])

    try:
        subject, text, html, from_email, reply_to = render_notification_email(notification)
        delivered = send_html_email(
            kind='candidate_notification',
            priority=EmailPriority.TRANSACTIONAL,
            subject=subject,
            text=text,
            html=html,
            to=notification.recipient.email,
            from_email=from_email,
            reply_to=reply_to,
        )
    except Exception as error:  # noqa: BLE001 - the outbox row owns the retry state
        status = (
            Status.FAILED
            if notification.email_attempts >= MAX_DELIVERY_ATTEMPTS
            else Status.PENDING
        )
        CandidateNotification.objects.filter(pk=notification.pk).update(
            email_status=status, email_last_error=str(error)[:2000]
        )
        logger.warning('Candidate notification email %s failed: %s', notification.pk, status)
        record_metric('candidate_notification_email', status=status)
        return status

    if not delivered:
        CandidateNotification.objects.filter(pk=notification.pk).update(
            email_status=Status.SKIPPED, email_last_error=''
        )
        record_metric(
            'candidate_notification_email', status=Status.SKIPPED, reason='undeliverable_address'
        )
        return Status.SKIPPED
    CandidateNotification.objects.filter(pk=notification.pk).update(
        email_status=Status.SENT, email_sent_at=timezone.now(), email_last_error=''
    )
    record_metric('candidate_notification_email', status=Status.SENT)
    return Status.SENT


def mark_candidate_notification_read(user, public_id):
    """Return the delivered notice marked read, or None when it is not the user's."""
    notification = (
        CandidateNotification.objects.filter(
            recipient=user, public_id=public_id, delivered_at__isnull=False, show_in_inbox=True
        )
        .only('pk', 'read_at')
        .first()
    )
    if notification is None:
        return None
    if notification.read_at is None and CandidateNotification.objects.filter(
        pk=notification.pk, read_at__isnull=True
    ).update(read_at=timezone.now()):
        push_to_user(user.pk, _READ_EVENT)
    return CandidateNotification.objects.get(pk=notification.pk)


def mark_all_candidate_notifications_read(user, scope=None):
    updated = (
        CandidateNotification.objects.inbox(user, scope)
        .filter(read_at__isnull=True)
        .update(read_at=timezone.now())
    )
    if updated:
        push_to_user(user.pk, _READ_EVENT)
    return updated


# Other tabs of the same account refresh their badge.
_READ_EVENT = {'type': 'notification.read', 'scope': 'candidate'}


def purge_expired_candidate_notifications(*, now=None):
    cutoff = (now or timezone.now()) - timedelta(
        days=retention_days(
            'candidate_notification_retention_days',
            settings.CANDIDATE_NOTIFICATION_RETENTION_DAYS,
            minimum=30,
        )
    )
    deleted, _ = CandidateNotification.objects.filter(created_at__lt=cutoff).delete()
    return deleted
