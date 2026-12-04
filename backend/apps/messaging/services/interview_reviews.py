"""Kết thúc sớm và đánh giá theo vòng phỏng vấn.

Người dự buổi (người tổ chức, người phỏng vấn) chấm trong ProCV, mỗi người một phiếu.
Người chỉ chấm (đồng nghiệp hay người ngoài) dùng link cá nhân gắn vòng (ADR-0043), và
HR nhập thay khi người phỏng vấn chỉ nhận xét miệng. Quyết định cuối vẫn là nút Trúng tuyển / Không phù hợp
của người tổ chức; phiếu chỉ để tham khảo, không chặn quyết định.
"""

from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from apps.applications.models import Application, ApplicationReview
from apps.applications.services import (
    active_review_links,
    notify_round_links_ended,
    remind_review_link,
)
from apps.employers.models import EmployerNotification
from apps.employers.services import ensure_recruiter_candidate_data_access

from ..domain import InterviewAccess
from ..models import InterviewAppointment
from .interviews import _push_cards, sync_interview_end
from .notifications import notify_review_request, notify_review_submitted

Status = InterviewAppointment.Status
# Mỗi người chỉ được nhắc chấm (tự động hoặc bấm "Nhắc") một lần trong khoảng này.
REMIND_COOLDOWN = timedelta(hours=24)
# Buổi kết thúc lâu hơn chừng này trước khi tác vụ nền chạy thì không mời chấm nữa
# (tránh dồn thông báo cho các buổi cũ ngay sau lần triển khai đầu).
REQUEST_WINDOW = timedelta(days=1)


def round_actions(interview, access, now=None):
    return interview.round_actions(access, now or timezone.now())


def _locked(user, public_id):
    """Buổi hẹn người gọi liên quan, khóa hàng; NTD không liên quan nhận 404."""
    interview = (
        InterviewAppointment.objects.select_for_update(of=('self',))
        .select_related('conversation__job__posted_by', 'conversation__candidate', 'application')
        .prefetch_related('interviewers')
        .filter(public_id=public_id)
        .first()
    )
    access = interview.access_for(user) if interview is not None else None
    if access is None:
        raise NotFound
    return interview, access


def _require(interview, access, action, message):
    if not round_actions(interview, access)[action]:
        raise ValidationError({'detail': message})


@transaction.atomic
def end_interview(user, public_id):
    """Kết thúc buổi đang diễn ra; mời các thành viên khác chấm ngay."""
    interview, access = _locked(user, public_id)
    ensure_recruiter_candidate_data_access(user)
    _require(interview, access, 'end', _('Chỉ kết thúc được buổi phỏng vấn đang diễn ra.'))
    now = timezone.now()
    interview.ended_at = now
    interview.ended_by = user
    interview.review_requested_at = now
    interview.save(update_fields=['ended_at', 'ended_by', 'review_requested_at', 'updated_at'])
    sync_interview_end(interview.application_id)
    _push_cards(interview.conversation, [interview])
    others = [member for member, _access in interview.round_members() if member.pk != user.pk]
    notify_review_request(interview, others, kind='ended')
    notify_round_links_ended(interview)
    return interview


def _review_fields(data):
    return {
        'recommendation': data['recommendation'],
        'rating': data.get('rating'),
        'strengths': (data.get('strengths') or '').strip(),
        'concerns': (data.get('concerns') or '').strip(),
    }


@transaction.atomic
def save_my_review(user, public_id, data):
    """Gửi hoặc sửa phiếu của chính mình cho một vòng đã kết thúc."""
    interview, access = _locked(user, public_id)
    ensure_recruiter_candidate_data_access(user)
    _require(interview, access, 'review', _('Vòng này chưa (hoặc không còn) nhận đánh giá.'))
    review, created = ApplicationReview.objects.update_or_create(
        interview=interview,
        author=user,
        source=ApplicationReview.Source.MEMBER,
        defaults={'application': interview.application, **_review_fields(data)},
    )
    if created:
        notify_review_submitted(interview, review, user)
    return review


def _organizer_interview(user, public_id, action, message):
    interview, access = _locked(user, public_id)
    if access != InterviewAccess.ORGANIZER:
        raise PermissionDenied(_('Chỉ người tổ chức buổi phỏng vấn làm được việc này.'))
    ensure_recruiter_candidate_data_access(user)
    _require(interview, access, action, message)
    return interview


@transaction.atomic
def save_proxy_review(user, public_id, data, *, review_id=None):
    """HR nhập phiếu thay người phỏng vấn (vd trưởng nhóm chỉ nhận xét miệng)."""
    interview = _organizer_interview(
        user, public_id, 'proxy_review', _('Vòng này chưa (hoặc không còn) nhận đánh giá.')
    )
    fields = {**_review_fields(data), 'reviewer_name': data['reviewer_name'].strip()}
    if review_id is None:
        return ApplicationReview.objects.create(
            source=ApplicationReview.Source.PROXY,
            application=interview.application,
            interview=interview,
            author=user,
            **fields,
        )
    review = _proxy_review(interview, review_id)
    for field, value in fields.items():
        setattr(review, field, value)
    review.save(update_fields=[*fields, 'updated_at'])
    return review


def _proxy_review(interview, review_id):
    review = ApplicationReview.objects.filter(
        pk=review_id, interview=interview, source=ApplicationReview.Source.PROXY
    ).first()
    if review is None:
        raise NotFound
    return review


@transaction.atomic
def delete_proxy_review(user, public_id, review_id):
    interview = _organizer_interview(
        user, public_id, 'proxy_review', _('Vòng này không còn sửa đánh giá được.')
    )
    _proxy_review(interview, review_id).delete()


def _reminded_recently(user, interview, now):
    return EmployerNotification.objects.filter(
        recipient=user,
        event_type=EmployerNotification.EventType.INTERVIEW_REVIEW_REQUESTED,
        dedupe_key__contains=f':{interview.public_id}:{user.pk}:',
        created_at__gt=now - REMIND_COOLDOWN,
    ).exists()


@transaction.atomic
def remind_reviewer(user, public_id, *, member):
    """Nhắc một người dự buổi chưa chấm (thông báo). Link chấm nhắc ở hồ sơ (ADR-0043)."""
    interview = _organizer_interview(
        user, public_id, 'proxy_review', _('Chỉ nhắc được sau khi buổi phỏng vấn kết thúc.')
    )
    now = timezone.now()
    target = next(
        (
            person
            for person, _access in interview.round_members()
            if person.public_id == member and person.pk != user.pk
        ),
        None,
    )
    if target is None:
        raise NotFound
    if ApplicationReview.objects.filter(
        interview=interview, author=target, source=ApplicationReview.Source.MEMBER
    ).exists():
        raise ValidationError({'detail': _('Người này đã gửi đánh giá.')})
    if _reminded_recently(target, interview, now):
        raise ValidationError({'detail': _('Người này vừa được nhắc trong 24 giờ qua.')})
    notify_review_request(
        interview, [target], kind='reminder', actor=user, stamp=f'{now:%Y%m%d%H%M%S}'
    )


def _pending_members(interview):
    reviewed = set(
        ApplicationReview.objects.filter(
            interview=interview, source=ApplicationReview.Source.MEMBER
        ).values_list('author_id', flat=True)
    )
    return [member for member, _access in interview.round_members() if member.pk not in reviewed]


def _due_rounds(now):
    return (
        InterviewAppointment.objects.select_related(
            'conversation__job__posted_by', 'conversation__candidate', 'application'
        )
        .prefetch_related('interviewers')
        .filter(
            status=Status.ACCEPTED,
            application__status=Application.Status.INTERVIEWED,
            starts_at__lte=now,
        )
    )


def send_interview_review_requests(now=None, *, batch=200):
    """Tác vụ nền: mời chấm khi buổi hết giờ, nhắc một lần sau 24 giờ nếu còn người chưa chấm."""
    now = now or timezone.now()
    sent = 0
    # Buổi dài nhất 8 giờ: lọc thô theo giờ bắt đầu, phần chính xác do giờ kết thúc quyết định.
    fresh = _due_rounds(now).filter(
        review_requested_at__isnull=True,
        starts_at__gte=now - REQUEST_WINDOW - timedelta(hours=8),
    )
    for interview in fresh.order_by('starts_at')[:batch]:
        if interview.ends_at > now:
            continue
        InterviewAppointment.objects.filter(pk=interview.pk).update(review_requested_at=now)
        if interview.ends_at < now - REQUEST_WINDOW:
            continue
        notify_review_request(interview, _pending_members(interview), kind='ended')
        notify_round_links_ended(interview)
        sent += 1
    stale = _due_rounds(now).filter(
        review_reminded_at__isnull=True,
        review_requested_at__lte=now - REMIND_COOLDOWN,
    )
    for interview in stale.order_by('review_requested_at')[:batch]:
        InterviewAppointment.objects.filter(pk=interview.pk).update(review_reminded_at=now)
        pending = [
            member
            for member in _pending_members(interview)
            if not _reminded_recently(member, interview, now)
        ]
        notify_review_request(interview, pending, kind='reminder', stamp='auto')
        links = active_review_links(interview=interview, review__isnull=True).select_related(
            'recipient', 'interview', 'application__job', 'application__candidate'
        )
        for link in links:
            remind_review_link(link, now=now)
        sent += 1
    return sent
