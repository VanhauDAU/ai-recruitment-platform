"""Việc nền của ProCV Connect: email nhắc tin chưa đọc, nhắc lịch phỏng vấn."""

from collections import defaultdict
from datetime import timedelta

from django.db.models import Count, Exists, F, OuterRef
from django.utils import timezone

from apps.applications.models import Application
from apps.candidates.selectors import candidate_message_email_enabled
from apps.employers.services import connect_message_email_enabled

from ..domain import Role
from ..models import Conversation, InterviewAppointment, Message
from .interviews import cancel_unanswered_rounds
from .notifications import (
    notify_interview_reminder,
    notify_interview_response_reminder,
    notify_interview_unanswered,
    send_unread_digest,
)
from .policy import unread_email_cooldown, unread_email_delay
from .realtime import recruiter_may_receive

BATCH = 200


HUMAN_KINDS = (
    Message.Kind.TEXT,
    Message.Kind.JOB,
    Message.Kind.CV,
    Message.Kind.FILE,
    Message.Kind.IMAGE,
)


def send_unread_message_emails(now=None):
    """Email tin nhắn chưa đọc, trả số email đã gửi.

    Mỗi đợt chưa đọc của một cuộc trò chuyện chỉ xét một lần (đọc xong mới nhắc lại).
    Mỗi người nhận một email gom mọi cuộc trò chuyện chưa đọc, cách lần trước ít nhất
    ``unread_email_cooldown``; chỉ tính tin do người gửi; ai tắt trong cài đặt thì thôi.
    """
    delay = unread_email_delay()
    if delay is None:
        return 0
    now = now or timezone.now()
    return sum(
        _send_unread_emails(role, now, now - delay, unread_email_cooldown())
        for role in (Role.CANDIDATE, Role.RECRUITER)
    )


def _send_unread_emails(role, now, cutoff, cooldown):
    prefix = 'candidate' if role == Role.CANDIDATE else 'recruiter'
    owner = 'candidate' if role == Role.CANDIDATE else 'job__posted_by'
    rows = Conversation.objects.select_related('job__posted_by', 'company', 'candidate').filter(
        **{
            f'{prefix}_unread__gt': 0,
            f'{prefix}_emailed_seq__lte': F(f'{prefix}_last_read_seq'),
            'last_message_at__lte': cutoff,
        }
    )
    if cooldown:
        recent = Conversation.objects.filter(
            **{owner: OuterRef(owner), f'{prefix}_emailed_at__gt': now - cooldown}
        )
        rows = rows.exclude(Exists(recent))
    rows = list(rows.order_by('last_message_at')[:BATCH])
    if not rows:
        return 0
    other = Role.RECRUITER if role == Role.CANDIDATE else Role.CANDIDATE
    human = dict(
        Message.objects.filter(
            conversation__in=rows,
            sender_role=other,
            kind__in=HUMAN_KINDS,
            seq__gt=F(f'conversation__{prefix}_last_read_seq'),
            recalled_at__isnull=True,
            erased_at__isnull=True,
        )
        .order_by()
        .values_list('conversation')
        .annotate(count=Count('id'))
    )
    by_user = defaultdict(list)
    for conversation in rows:
        user = conversation.candidate if role == Role.CANDIDATE else conversation.job.posted_by
        by_user[user].append(conversation)

    sent = 0
    for user, conversations in by_user.items():
        unread = [
            (conversation, human[conversation.pk])
            for conversation in conversations
            if human.get(conversation.pk)
        ]
        emailing = bool(unread) and _wants_message_email(role, user)
        for conversation in conversations:
            setattr(conversation, f'{prefix}_emailed_seq', conversation.last_seq)
            if emailing and human.get(conversation.pk):
                setattr(conversation, f'{prefix}_emailed_at', now)
        Conversation.objects.bulk_update(
            conversations, [f'{prefix}_emailed_seq', f'{prefix}_emailed_at']
        )
        if emailing and send_unread_digest(user, role, unread):
            sent += 1
    return sent


def _wants_message_email(role, user):
    if role == Role.CANDIDATE:
        return candidate_message_email_enabled(user)
    return recruiter_may_receive(user) and connect_message_email_enabled(user)


def send_interview_reminders(now=None):
    """Nhắc hai bên trước 24 giờ và 1 giờ; lịch đặt sát giờ chỉ nhận lần nhắc 1 giờ."""
    now = now or timezone.now()
    accepted = (
        InterviewAppointment.objects.select_related(
            'conversation__job__posted_by',
            'conversation__company',
            'conversation__candidate',
            'application',
        )
        .filter(status=InterviewAppointment.Status.ACCEPTED, starts_at__gt=now)
        .exclude(application__status__in=Application.TERMINAL_STATUSES)
    )
    sent = 0
    for interview in accepted.filter(
        starts_at__lte=now + timedelta(hours=1), reminded_1h_at__isnull=True
    ):
        notify_interview_reminder(interview, hours=1)
        InterviewAppointment.objects.filter(pk=interview.pk).update(
            reminded_1h_at=now, reminded_24h_at=now
        )
        sent += 1
    for interview in accepted.filter(
        starts_at__lte=now + timedelta(hours=24), reminded_24h_at__isnull=True
    ):
        notify_interview_reminder(interview, hours=24)
        InterviewAppointment.objects.filter(pk=interview.pk).update(reminded_24h_at=now)
        sent += 1
    return sent


RESPONSE_REMINDER_BEFORE = timedelta(hours=24)
UNANSWERED_ALERT_BEFORE = timedelta(hours=2)


def _response_reminder_due(interview):
    """Nhắc trả lời trước giờ hẹn 24 giờ; lời mời gửi sát giờ hơn thì nhắc ở nửa thời gian còn lại."""
    halfway = interview.created_at + (interview.starts_at - interview.created_at) / 2
    return max(interview.starts_at - RESPONSE_REMINDER_BEFORE, halfway)


def follow_up_unanswered_interviews(now=None):
    """Lời mời chưa được trả lời: nhắc ứng viên một lần, báo người tổ chức một lần khi còn
    2 giờ, quá giờ hẹn thì tự hủy vòng. Người tổ chức không phải thao tác gì."""
    now = now or timezone.now()
    open_rounds = (
        InterviewAppointment.objects.select_related(
            'conversation__job__posted_by',
            'conversation__company',
            'conversation__candidate',
            'application',
        )
        .filter(status__in=InterviewAppointment.OPEN_STATUSES, starts_at__gt=now)
        .exclude(application__status__in=Application.TERMINAL_STATUSES)
    )
    sent = 0
    for interview in open_rounds.filter(
        status=InterviewAppointment.Status.PROPOSED, response_reminded_at__isnull=True
    ):
        if now < _response_reminder_due(interview):
            continue
        notify_interview_response_reminder(interview)
        InterviewAppointment.objects.filter(pk=interview.pk).update(response_reminded_at=now)
        sent += 1
    for interview in open_rounds.filter(
        unanswered_alerted_at__isnull=True, starts_at__lte=now + UNANSWERED_ALERT_BEFORE
    ):
        # Lịch đặt sát giờ thì người tổ chức tự biết là gấp; chỉ báo lịch đã chờ từ trước.
        if interview.created_at < interview.starts_at - UNANSWERED_ALERT_BEFORE:
            notify_interview_unanswered(interview)
            sent += 1
        InterviewAppointment.objects.filter(pk=interview.pk).update(unanswered_alerted_at=now)
    return sent + cancel_unanswered_rounds(now)
