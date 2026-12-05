"""Lịch hẹn phỏng vấn trong hội thoại: NTD đề xuất, ứng viên phản hồi, hai bên được nhắc."""

import logging
from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy as _lazy
from rest_framework.exceptions import APIException, NotFound, ValidationError

from apps.applications.models import Application, ApplicationReviewLink
from apps.applications.services import (
    InvalidApplicationStatusTransition,
    ReviewLinkRejected,
    change_application_status,
    enqueue_review_link_email,
    invite_reviewers,
    record_interview_end,
    release_pending_review_emails,
    round_link_expiry,
)
from apps.employers.services import ensure_recruiter_candidate_data_access
from apps.realtime.services import (
    notify_company_interview_changed,
    notify_company_review_changed,
)

from ..domain import Role, SystemEvent
from ..models import InterviewAppointment, Message
from .conversations import start_recruiter_conversation
from .messages import append_message, ensure_can_send, lock_conversation
from .notifications import (
    CANDIDATE_INTERVIEWS_PATH,
    enqueue_interview_calendar,
    notify_candidate_interview,
    notify_recruiter_interview,
)
from .realtime import push_message

logger = logging.getLogger(__name__)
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
    """Đổi giờ: link chấm còn hiệu lực của vòng đi theo vòng mới, link giữ nguyên. Người đã nhận
    email được báo giờ mới khi ứng viên chốt giờ đó, không báo giờ còn có thể đổi tiếp."""
    moved = ApplicationReviewLink.objects.filter(interview=old, revoked_at__isnull=True)
    moved.update(interview=new, expires_at=round_link_expiry(new))
    ApplicationReviewLink.objects.filter(
        interview=new, revoked_at__isnull=True, emailed_at__isnull=False, pending_email=''
    ).update(pending_email='rescheduled')


def _revoke_round_links(interview):
    """Hủy buổi hoặc ứng viên từ chối: thu hồi link chấm của vòng và báo người chấm qua email."""
    links = list(ApplicationReviewLink.objects.filter(interview=interview, revoked_at__isnull=True))
    ApplicationReviewLink.objects.filter(pk__in=[link.pk for link in links]).update(
        revoked_at=timezone.now()
    )
    for link in links:
        if _was_emailed(link):
            enqueue_review_link_email(link, kind='cancelled')


def _was_emailed(link):
    """Chỉ báo đổi giờ/hủy cho người đã nhận email mời; người mời không gửi mail thì thôi."""
    return bool(link.email and link.emailed_at)


def _invite_round_reviewers(recruiter, interview, reviewers, *, notify=True):
    """Người chấm nhập ở form đặt lịch: một link cho vòng, cùng luồng "Mời đánh giá"."""
    if not reviewers:
        return
    try:
        invite_reviewers(
            interview.application,
            actor=recruiter,
            interview=interview,
            outsiders=reviewers,
            notify=notify,
        )
    except ReviewLinkRejected as error:
        raise ValidationError({'reviewers': str(error)}) from error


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
        internal_note=data.get('internal_note', ''),
    )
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
            sync_interview_end(application.pk)
            enqueue_interview_calendar(replaced, cancelled=True)
    if not invited:
        notify_candidate_interview(conversation, interview, scheduled=True)
    _invite_round_reviewers(
        recruiter, interview, data.get('reviewers'), notify=data.get('notify_reviewers', True)
    )
    notify_company_interview_changed(
        conversation.company_id,
        application_public_id=application.public_id,
        interview_public_id=interview.public_id,
    )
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


def _error_text(error):
    """Câu lỗi đầu tiên của một lỗi DRF (chi tiết có thể là chuỗi, danh sách hoặc dict)."""
    detail = error.detail
    while isinstance(detail, dict | list) and detail:
        detail = next(iter(detail.values())) if isinstance(detail, dict) else detail[0]
    return str(detail or error)


def schedule_interviews_for_applications(recruiter, slots, data):
    """Đặt lịch cho nhiều hồ sơ một lần (trang lịch): ``slots`` là ``[(hồ sơ, giờ bắt đầu)]``,
    ``data`` là phần chung (thời lượng, hình thức, nơi/link, ghi chú).

    Mỗi hồ sơ một giao dịch riêng như đặt lẻ: hồ sơ lỗi (đã có kết quả, trùng giờ, bị chặn…)
    không kéo hồ sơ khác theo. Phần chung sai thì báo một lần, chưa gửi gì.
    Trả ``[(mã hồ sơ, buổi hẹn hoặc None, câu lỗi hoặc '')]`` theo thứ tự gửi lên.
    """
    ensure_recruiter_candidate_data_access(recruiter)
    _validate_place(data['mode'], data.get('location'), data.get('meeting_url'))
    results = []
    for application_public_id, starts_at in slots:
        try:
            interview = schedule_interview_for_application(
                recruiter, application_public_id, {**data, 'starts_at': starts_at}
            )
        except APIException as error:
            results.append((application_public_id, None, _error_text(error)))
        else:
            results.append((application_public_id, interview, ''))
    return results


def _locked_interview(public_id, **owner):
    interview = (
        InterviewAppointment.objects.select_for_update(of=('self',))
        .select_related('conversation', 'application')
        .filter(public_id=public_id, **owner)
        .first()
    )
    if interview is None:
        raise NotFound
    return interview


def _ensure_can_respond(interview, now):
    """Chỉ lời mời còn chờ, chưa tới giờ hẹn, mới trả lời được. Lịch đã nhận là đã chốt: muốn
    đổi thì ứng viên nhắn nhà tuyển dụng, người tổ chức dùng "Đổi giờ"."""
    if interview.status != Status.PROPOSED or interview.starts_at <= now:
        raise ValidationError({'detail': _('Lịch hẹn này không còn chờ phản hồi.')})


@transaction.atomic
def respond_to_interview(candidate, public_id, action, note=''):
    interview = _locked_interview(public_id, conversation__candidate=candidate)
    if action not in RESPONSES:
        raise ValidationError({'action': _('Phản hồi không hợp lệ.')})
    now = timezone.now()
    _ensure_can_respond(interview, now)
    conversation = lock_conversation(candidate, Role.CANDIDATE, interview.conversation.public_id)
    ensure_can_send(conversation, Role.CANDIDATE)
    status, event = RESPONSES[action]
    interview.status = status
    interview.candidate_note = str(note or '').strip()[:1000]
    interview.responded_at = now
    interview.save(update_fields=['status', 'candidate_note', 'responded_at', 'updated_at'])
    if status == Status.ACCEPTED:
        sync_interview_end(interview.application_id)
        release_pending_review_emails(interview)
    elif status == Status.DECLINED:
        _revoke_round_links(interview)
    _push_cards(conversation, [interview])
    _system(conversation, event, Role.CANDIDATE, interview)
    notify_recruiter_interview(conversation, interview, action)
    notify_company_interview_changed(
        conversation.company_id,
        application_public_id=interview.application.public_id,
        interview_public_id=interview.public_id,
    )
    return interview


def _recruiter_interview(recruiter, public_id):
    interview = _locked_interview(public_id, conversation__job__posted_by=recruiter)
    conversation = lock_conversation(recruiter, Role.RECRUITER, interview.conversation.public_id)
    return interview, conversation


def _cancel_round(interview, conversation, *, actor_role, actor=None, note=''):
    """Hủy một vòng còn hiệu lực: thu hồi link chấm, cập nhật thẻ và gỡ khỏi lịch cá nhân
    (.ics CANCEL) nếu đã nhận. Báo ứng viên là việc của người gọi."""
    was_accepted = interview.status == Status.ACCEPTED
    interview.status = Status.CANCELLED
    if note:
        interview.note = f'{interview.note}\n{str(note).strip()[:1000]}'.strip()
    interview.save(update_fields=['status', 'note', 'updated_at'])
    if was_accepted:
        sync_interview_end(interview.application_id)
    _revoke_round_links(interview)
    _push_cards(conversation, [interview])
    _system(conversation, SystemEvent.INTERVIEW_CANCELLED, actor_role, interview)
    if was_accepted:
        enqueue_interview_calendar(interview, cancelled=True)
    notify_company_interview_changed(
        conversation.company_id,
        application_public_id=interview.application.public_id,
        interview_public_id=interview.public_id,
    )


@transaction.atomic
def cancel_interview(recruiter, public_id, note=''):
    interview, conversation = _recruiter_interview(recruiter, public_id)
    if interview.status not in (*InterviewAppointment.OPEN_STATUSES, Status.ACCEPTED):
        raise ValidationError({'detail': _('Lịch hẹn này không thể hủy.')})
    _cancel_round(interview, conversation, actor_role=Role.RECRUITER, actor=recruiter, note=note)
    notify_candidate_interview(conversation, interview, scheduled=False)
    return interview


CLOSE_GRACE = timedelta(seconds=75)
WITHDRAWN_NOTE = _lazy('Ứng viên đã rút hồ sơ.')
DECIDED_NOTE = _lazy('Hồ sơ đã có kết quả.')


def close_application_rounds(application_id, now=None):
    """Hồ sơ đã rút hoặc đã có kết quả: hủy các vòng chưa kết thúc (ADR-0043).

    Chạy sau cửa sổ hoàn tác của quyết định (tác vụ hẹn giờ và lượt quét định kỳ), nên
    hoàn tác trong 15 giây không làm mất lịch. Trả số vòng đã hủy.
    """
    now = now or timezone.now()
    with transaction.atomic():
        rounds = [
            item
            for item in InterviewAppointment.objects.select_for_update(of=('self',))
            .select_related('conversation__job', 'conversation__candidate', 'application')
            .filter(
                application_id=application_id,
                application__status__in=Application.TERMINAL_STATUSES,
                status__in=LIVE,
            )
            .order_by('starts_at')
            if item.ends_at > now
        ]
        for interview in rounds:
            withdrawn = interview.application.status == Application.Status.WITHDRAWN
            _cancel_round(
                interview,
                interview.conversation,
                actor_role=Role.CANDIDATE if withdrawn else Role.RECRUITER,
                note=str(WITHDRAWN_NOTE if withdrawn else DECIDED_NOTE),
            )
    return len(rounds)


def close_rounds_of_closed_applications(now=None):
    """Lượt quét định kỳ: lưới an toàn cho mọi đường đóng hồ sơ (tự từ chối, chặn, admin)."""
    now = now or timezone.now()
    application_ids = (
        InterviewAppointment.objects.filter(
            status__in=LIVE,
            starts_at__gt=now - timedelta(minutes=480),
            application__status__in=Application.TERMINAL_STATUSES,
            application__status_updated_at__lte=now - CLOSE_GRACE,
        )
        .values_list('application_id', flat=True)
        .distinct()
    )
    return sum(close_application_rounds(pk, now) for pk in list(application_ids))


UNANSWERED_NOTES = {
    Status.PROPOSED: _lazy('Ứng viên không trả lời lịch hẹn trước giờ phỏng vấn.'),
    Status.RESCHEDULE_REQUESTED: _lazy('Chưa có giờ mới theo đề nghị đổi giờ của ứng viên.'),
}
UNANSWERED_WINDOW = timedelta(days=1)


def cancel_unanswered_rounds(now=None):
    """Qua giờ hẹn mà lời mời chưa được trả lời (hoặc ứng viên xin đổi mà chưa có giờ mới): tự
    hủy để vòng không treo ở "Quá hạn" và người tổ chức không phải dọn tay. Chỉ xét vòng vừa
    quá giờ trong một ngày, tránh báo dồn cho lịch cũ. Trả số vòng đã hủy."""
    now = now or timezone.now()
    due = list(
        InterviewAppointment.objects.filter(
            status__in=InterviewAppointment.OPEN_STATUSES,
            starts_at__lte=now,
            starts_at__gt=now - UNANSWERED_WINDOW,
        )
        .exclude(application__status__in=Application.TERMINAL_STATUSES)
        .values_list('pk', flat=True)
    )
    cancelled = 0
    for pk in due:
        with transaction.atomic():
            interview = (
                InterviewAppointment.objects.select_for_update(of=('self',))
                .select_related(
                    'conversation__job',
                    'conversation__candidate',
                    'conversation__company',
                    'application',
                )
                .filter(pk=pk, status__in=InterviewAppointment.OPEN_STATUSES)
                .first()
            )
            if interview is None:
                continue
            note = str(UNANSWERED_NOTES[interview.status])
            _cancel_round(interview, interview.conversation, actor_role=Role.RECRUITER, note=note)
            notify_candidate_interview(interview.conversation, interview, scheduled=False)
        cancelled += 1
    return cancelled


EDITABLE_FIELDS = ('round_name', 'note', 'internal_note', 'location', 'meeting_url')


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
    place_changed = bool({'location', 'meeting_url'} & set(changed))
    if place_changed:
        interview.ics_sequence += 1
    if changed:
        interview.save(update_fields=[*changed, 'ics_sequence', 'updated_at'])
    if changed:
        _push_cards(conversation, [interview])
        notify_company_interview_changed(
            conversation.company_id,
            application_public_id=interview.application.public_id,
            interview_public_id=interview.public_id,
        )
    if place_changed:
        notify_candidate_interview(conversation, interview, scheduled=False)
        if interview.status == Status.ACCEPTED:
            enqueue_interview_calendar(interview)
        for link in ApplicationReviewLink.objects.filter(
            interview=interview,
            revoked_at__isnull=True,
            emailed_at__isnull=False,
            pending_email='',
        ):
            enqueue_review_link_email(link, kind='updated')
    return interview


def enqueue_close_application_rounds(application_id, delay):
    """Hẹn hủy vòng của hồ sơ vừa đóng, sau cửa sổ hoàn tác; lỗi hàng đợi để lượt quét lo."""

    def enqueue():
        from ..tasks import close_application_rounds as task

        try:
            task.apply_async((application_id,), countdown=delay.total_seconds() + 5)
        except Exception:  # noqa: BLE001 - lượt quét 5 phút vẫn hủy
            logger.exception('Unable to enqueue round closing for application %s.', application_id)

    transaction.on_commit(enqueue)


@transaction.atomic
def release_departed_member(user, company_id, *, cancel_organized_rounds=False, now=None):
    """NTD rời công ty: thu hồi link chấm còn hạn ở công ty đó; nếu các tin của họ không được
    bàn giao cho người khác thì hủy luôn các vòng phỏng vấn chưa diễn ra của các tin đó."""
    now = now or timezone.now()
    email = (user.email or '').lower()
    revoked = 0
    if email:
        revoked = ApplicationReviewLink.objects.filter(
            email=email,
            application__job__company_id=company_id,
            revoked_at__isnull=True,
            expires_at__gt=now,
        ).update(revoked_at=now)
    if revoked:
        notify_company_review_changed(company_id)
    if cancel_organized_rounds:
        rounds = [
            item
            for item in InterviewAppointment.objects.select_for_update(of=('self',))
            .select_related('conversation__job', 'conversation__candidate', 'application')
            .filter(
                conversation__company_id=company_id,
                conversation__job__posted_by=user,
                status__in=LIVE,
            )
            .order_by('starts_at')
            if item.ends_at > now
        ]
        note = str(
            _('Người phụ trách tuyển dụng đã thay đổi; công ty sẽ liên hệ đặt lại lịch nếu cần.')
        )
        for interview in rounds:
            _cancel_round(interview, interview.conversation, actor_role=Role.RECRUITER, note=note)
    return revoked
