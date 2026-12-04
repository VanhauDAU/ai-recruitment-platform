"""Lịch hẹn phỏng vấn trong hội thoại: NTD đề xuất, ứng viên phản hồi, hai bên được nhắc."""

from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, ValidationError

from apps.applications.models import Application, ApplicationReviewLink
from apps.applications.services import (
    InvalidApplicationStatusTransition,
    change_application_status,
    record_interview_end,
    round_link_expiry,
)
from apps.employers.services import CandidateDataBlocked, ensure_recruiter_candidate_data_access

from ..domain import MAX_INTERVIEWERS, Role, SystemEvent
from ..models import InterviewAppointment, Message, company_colleagues
from .conversations import start_recruiter_conversation
from .messages import append_message, ensure_can_send, lock_conversation
from .notifications import (
    CANDIDATE_INTERVIEWS_PATH,
    enqueue_interview_calendar,
    notify_candidate_interview,
    notify_interviewers,
    notify_recruiter_interview,
)
from .realtime import push_message

Status = InterviewAppointment.Status
MIN_LEAD = timedelta(minutes=5)
RESPONSES = {
    'accept': (Status.ACCEPTED, SystemEvent.INTERVIEW_ACCEPTED),
    'decline': (Status.DECLINED, SystemEvent.INTERVIEW_DECLINED),
    'reschedule': (Status.RESCHEDULE_REQUESTED, SystemEvent.INTERVIEW_RESCHEDULE_REQUESTED),
}


def _ended(interview):
    return timezone.now() >= interview.ends_at


def _push_cards(conversation, interviews):
    for message in Message.objects.select_related('interview__application').filter(
        interview__in=interviews, kind=Message.Kind.INTERVIEW
    ):
        push_message(conversation, message, updated=True)


def _system(conversation, event, actor_role, interview):
    append_message(
        conversation,
        sender=None,
        role=Role.SYSTEM,
        kind=Message.Kind.SYSTEM,
        payload={'event': event, 'actor_role': str(actor_role), 'interview': interview.public_id},
        reader_role=actor_role,
    )


def _invite(application, recruiter):
    """Gửi lịch là mời phỏng vấn: hồ sơ chưa ở "Phỏng vấn" thì chuyển qua đúng luồng
    quyết định (lịch sử, hoạt động) và báo ứng viên ngay — một thông báo trỏ vào hội thoại.
    Trả True khi vừa chuyển trạng thái."""
    if application.status == Application.Status.INTERVIEWED:
        return False
    try:
        change_application_status(
            application,
            changed_by=recruiter,
            status=Application.Status.INTERVIEWED,
            notify_now=True,
            action_path=CANDIDATE_INTERVIEWS_PATH,
        )
    except InvalidApplicationStatusTransition as error:
        raise ValidationError({'detail': str(error)}) from error
    return True


def eligible_colleagues(recruiter, public_ids, *, field='interviewers'):
    """Đồng nghiệp cùng công ty, đang hoạt động, được xem dữ liệu ứng viên (lỗi gắn ``field``)."""
    ids = [value for value in dict.fromkeys(public_ids or []) if value]
    if len(ids) > MAX_INTERVIEWERS:
        raise ValidationError(
            {field: _('Mời tối đa %(count)s người phỏng vấn.') % {'count': MAX_INTERVIEWERS}}
        )
    users = list(company_colleagues(recruiter).filter(public_id__in=ids))
    if len(users) != len(ids):
        raise ValidationError({field: _('Chỉ mời được đồng nghiệp đang hoạt động trong công ty.')})
    for user in users:
        try:
            ensure_recruiter_candidate_data_access(user)
        except CandidateDataBlocked as error:
            raise ValidationError(
                {
                    field: _('%(name)s chưa đủ điều kiện xem dữ liệu ứng viên.')
                    % {'name': user.full_name or user.email}
                }
            ) from error
    return users


def _validate_place(mode, location, meeting_url):
    if mode == InterviewAppointment.Mode.ONLINE and not meeting_url:
        raise ValidationError({'meeting_url': _('Hãy nhập link họp trực tuyến.')})
    if mode == InterviewAppointment.Mode.ONSITE and not location:
        raise ValidationError({'location': _('Hãy nhập địa điểm phỏng vấn.')})


LIVE = (*InterviewAppointment.OPEN_STATUSES, Status.ACCEPTED)


def sync_interview_end(application_id):
    """Mốc chờ kết quả của hồ sơ = lúc kết thúc vòng đã nhận muộn nhất (None nếu không còn)."""
    ends = [
        item.ends_at
        for item in InterviewAppointment.objects.filter(
            application_id=application_id, status=Status.ACCEPTED
        ).only('starts_at', 'duration_minutes', 'ended_at')
    ]
    record_interview_end(application_id, max(ends) if ends else None)


def _move_round_reviewers(old, new):
    """Đổi giờ: người được mời chấm và link chấm còn hiệu lực đi theo vòng mới."""
    new.evaluators.set(old.evaluators.all())
    ApplicationReviewLink.objects.filter(interview=old, revoked_at__isnull=True).update(
        interview=new, expires_at=round_link_expiry(new)
    )


def _revoke_round_links(interview):
    """Hủy buổi: link chấm của vòng không còn dùng được."""
    ApplicationReviewLink.objects.filter(interview=interview, revoked_at__isnull=True).update(
        revoked_at=timezone.now()
    )


def _replaced_round(application, public_id):
    """Vòng được đổi giờ: còn hiệu lực và chưa diễn ra; không có ``replaces`` là thêm vòng."""
    if not public_id:
        return None
    item = (
        InterviewAppointment.objects.select_for_update()
        .filter(application=application, public_id=public_id, status__in=LIVE)
        .first()
    )
    if item is None or (item.status == Status.ACCEPTED and _ended(item)):
        raise ValidationError({'replaces': _('Vòng này không còn đổi giờ được.')})
    return item


def _ensure_no_overlap(application, starts_at, duration_minutes, replaced):
    """Hai vòng còn hiệu lực của cùng hồ sơ không được chồng giờ nhau."""
    end = starts_at + timedelta(minutes=duration_minutes)
    others = InterviewAppointment.objects.filter(
        application=application,
        status__in=LIVE,
        starts_at__lt=end,
        starts_at__gt=starts_at - timedelta(minutes=480),
    )
    if replaced:
        others = others.exclude(pk=replaced.pk)
    if any(item.ends_at > starts_at for item in others):
        raise ValidationError({'starts_at': _('Trùng giờ với một vòng khác của hồ sơ này.')})


def _propose(recruiter, conversation, data):
    application = ensure_can_send(conversation, Role.RECRUITER)
    if application is None or application.status in Application.TERMINAL_STATUSES:
        raise ValidationError({'detail': _('Chỉ hẹn phỏng vấn với hồ sơ đang xét tuyển.')})
    if data['starts_at'] < timezone.now() + MIN_LEAD:
        raise ValidationError({'starts_at': _('Giờ hẹn phải ở tương lai.')})
    _validate_place(data['mode'], data.get('location'), data.get('meeting_url'))
    interviewers = eligible_colleagues(recruiter, data.get('interviewers'))
    # Một hồ sơ có nhiều vòng song song; "Đổi giờ" (``replaces``) chỉ thay đúng vòng đó.
    replaced = _replaced_round(application, data.get('replaces'))
    _ensure_no_overlap(application, data['starts_at'], data['duration_minutes'], replaced)
    invited = _invite(application, recruiter)
    replaced_accepted = bool(replaced) and replaced.status == Status.ACCEPTED
    if replaced:
        replaced.status = Status.SUPERSEDED
        replaced.save(update_fields=['status', 'updated_at'])
    interview = InterviewAppointment.objects.create(
        conversation=conversation,
        application=application,
        proposed_by=recruiter,
        round_name=data.get('round_name', ''),
        starts_at=data['starts_at'],
        duration_minutes=data['duration_minutes'],
        mode=data['mode'],
        location=data.get('location', ''),
        meeting_url=data.get('meeting_url', ''),
        note=data.get('note', ''),
    )
    interview.interviewers.set(interviewers)
    if replaced:
        _move_round_reviewers(replaced, interview)
    message = append_message(
        conversation,
        sender=recruiter,
        role=Role.RECRUITER,
        kind=Message.Kind.INTERVIEW,
        interview=interview,
    )
    if replaced:
        _push_cards(conversation, [replaced])
        if replaced_accepted:
            # Lịch cũ đã nằm trong lịch cá nhân của các bên: gỡ ra khi bị thay.
            sync_interview_end(application.pk)
            enqueue_interview_calendar(replaced, cancelled=True)
    if not invited:
        # Đã ở "Phỏng vấn" (lịch mới, đổi giờ): báo riêng về lịch hẹn.
        notify_candidate_interview(conversation, interview, scheduled=True)
    notify_interviewers(interview, interviewers, event='assigned', actor=recruiter)
    return message


@transaction.atomic
def propose_interview(recruiter, public_id, data):
    ensure_recruiter_candidate_data_access(recruiter)
    conversation = lock_conversation(recruiter, Role.RECRUITER, public_id)
    return _propose(recruiter, conversation, data)


@transaction.atomic
def schedule_interview_for_application(recruiter, application_public_id, data):
    """Đặt lịch từ hồ sơ (drawer, trang lịch): mở hoặc lấy hội thoại rồi gửi thẻ mời trong đó."""
    conversation, _created = start_recruiter_conversation(
        recruiter, application_public_id=application_public_id
    )
    conversation = lock_conversation(recruiter, Role.RECRUITER, conversation.public_id)
    message = _propose(recruiter, conversation, data)
    return message.interview


def _locked_interview(public_id, **owner):
    interview = (
        InterviewAppointment.objects.select_for_update(of=('self',))
        .select_related('conversation')
        .filter(public_id=public_id, **owner)
        .first()
    )
    if interview is None:
        raise NotFound
    return interview


@transaction.atomic
def respond_to_interview(candidate, public_id, action, note=''):
    interview = _locked_interview(public_id, conversation__candidate=candidate)
    if action not in RESPONSES:
        raise ValidationError({'action': _('Phản hồi không hợp lệ.')})
    if interview.status != Status.PROPOSED or interview.starts_at <= timezone.now():
        raise ValidationError({'detail': _('Lịch hẹn này không còn chờ phản hồi.')})
    conversation = lock_conversation(candidate, Role.CANDIDATE, interview.conversation.public_id)
    ensure_can_send(conversation, Role.CANDIDATE)
    status, event = RESPONSES[action]
    interview.status = status
    interview.candidate_note = str(note or '').strip()[:1000]
    interview.responded_at = timezone.now()
    interview.save(update_fields=['status', 'candidate_note', 'responded_at', 'updated_at'])
    if status == Status.ACCEPTED:
        sync_interview_end(interview.application_id)
    elif status == Status.DECLINED:
        _revoke_round_links(interview)
    _push_cards(conversation, [interview])
    _system(conversation, event, Role.CANDIDATE, interview)
    notify_recruiter_interview(conversation, interview, action)
    notify_interviewers(interview, interview.interviewers.all(), event=action)
    return interview


def _recruiter_interview(recruiter, public_id):
    interview = _locked_interview(public_id, conversation__job__posted_by=recruiter)
    conversation = lock_conversation(recruiter, Role.RECRUITER, interview.conversation.public_id)
    return interview, conversation


@transaction.atomic
def cancel_interview(recruiter, public_id, note=''):
    interview, conversation = _recruiter_interview(recruiter, public_id)
    if interview.status not in (*InterviewAppointment.OPEN_STATUSES, Status.ACCEPTED):
        raise ValidationError({'detail': _('Lịch hẹn này không thể hủy.')})
    was_accepted = interview.status == Status.ACCEPTED
    interview.status = Status.CANCELLED
    if note:
        interview.note = f'{interview.note}\n{str(note).strip()[:1000]}'.strip()
    interview.save(update_fields=['status', 'note', 'updated_at'])
    if was_accepted:
        sync_interview_end(interview.application_id)
    _revoke_round_links(interview)
    _push_cards(conversation, [interview])
    _system(conversation, SystemEvent.INTERVIEW_CANCELLED, Role.RECRUITER, interview)
    notify_candidate_interview(conversation, interview, scheduled=False)
    notify_interviewers(interview, interview.interviewers.all(), event='cancelled', actor=recruiter)
    if was_accepted:
        enqueue_interview_calendar(interview, cancelled=True)
    return interview


EDITABLE_FIELDS = ('round_name', 'note', 'location', 'meeting_url')


@transaction.atomic
def update_interview_details(recruiter, public_id, data):
    """Sửa chi tiết không cần ứng viên xác nhận lại; đổi giờ hay hình thức thì đề xuất lại."""
    interview, conversation = _recruiter_interview(recruiter, public_id)
    if interview.status not in (*InterviewAppointment.OPEN_STATUSES, Status.ACCEPTED) or _ended(
        interview
    ):
        raise ValidationError({'detail': _('Lịch hẹn này không còn sửa được.')})
    changed = [
        field
        for field in EDITABLE_FIELDS
        if field in data and data[field] != getattr(interview, field)
    ]
    for field in changed:
        setattr(interview, field, data[field])
    _validate_place(interview.mode, interview.location, interview.meeting_url)
    # Ứng viên chỉ cần biết khi nơi gặp đổi; tên vòng và ghi chú hiện ngay trên thẻ.
    place_changed = bool({'location', 'meeting_url'} & set(changed))
    if place_changed:
        interview.ics_sequence += 1
    if changed:
        interview.save(update_fields=[*changed, 'ics_sequence', 'updated_at'])
    added = []
    if 'interviewers' in data:
        before = set(interview.interviewers.values_list('pk', flat=True))
        users = eligible_colleagues(recruiter, data['interviewers'])
        interview.interviewers.set(users)
        added = [user for user in users if user.pk not in before]
    if changed or added:
        _push_cards(conversation, [interview])
    if place_changed:
        notify_candidate_interview(conversation, interview, scheduled=False)
        notify_interviewers(
            interview, interview.interviewers.all(), event='updated', actor=recruiter
        )
        if interview.status == Status.ACCEPTED:
            enqueue_interview_calendar(interview)
    if added:
        notify_interviewers(interview, added, event='assigned', actor=recruiter)
        if interview.status == Status.ACCEPTED:
            enqueue_interview_calendar(interview, recipients=added)
    return interview
