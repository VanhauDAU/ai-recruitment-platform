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
from .notifications import notify_interview_reminder, send_unread_digest
from .policy import unread_email_cooldown, unread_email_delay
from .realtime import recruiter_may_receive

BATCH = 200


# Tin do người gửi mới đáng email; tin hệ thống (hủy/dời lịch) và thẻ mời phỏng vấn đã có
# thông báo riêng nên không tính.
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
        # Người vừa nhận email trong khoảng giãn cách: để lại, gom vào email kế tiếp.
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
        # Ghi mốc trước khi gửi: lỗi SMTP không làm email lặp mỗi 5 phút.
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
        .prefetch_related('interviewers')
        .filter(status=InterviewAppointment.Status.ACCEPTED, starts_at__gt=now)
        # Hồ sơ đã rút/có kết quả: vòng sắp bị hủy, không nhắc nữa (ADR-0043).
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
