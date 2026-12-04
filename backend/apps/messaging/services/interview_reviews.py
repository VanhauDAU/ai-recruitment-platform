"""Kết thúc sớm và đánh giá theo vòng phỏng vấn.

Mỗi thành viên của buổi (người tổ chức, người phỏng vấn, người được mời chấm) gửi một
phiếu riêng. Người không có tài khoản ProCV chấm qua link gắn vòng, và HR nhập thay khi
người phỏng vấn chỉ nhận xét miệng. Quyết định cuối vẫn là nút Trúng tuyển / Không phù hợp
của người tổ chức; phiếu chỉ để tham khảo, không chặn quyết định.
"""

from datetime import timedelta

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from apps.applications.models import Application, ApplicationReview, ApplicationReviewLink
from apps.applications.services import (
    ReviewNotShareable,
    create_review_link,
    enqueue_review_link_email,
)
from apps.employers.models import EmployerNotification
from apps.employers.services import ensure_recruiter_candidate_data_access

from ..domain import MAX_ROUND_MEMBERS, MAX_ROUND_REVIEW_LINKS, InterviewAccess
from ..models import InterviewAppointment
from .interviews import _push_cards, eligible_colleagues, sync_interview_end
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
        .prefetch_related('interviewers', 'evaluators')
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


@transaction.atomic
def add_evaluators(user, public_id, public_ids):
    """Mời thêm đồng nghiệp chấm vòng này (không coi là người đã dự buổi)."""
    interview = _organizer_interview(
        user, public_id, 'invite_reviewers', _('Vòng này không còn mời đánh giá được.')
    )
    current = {member.pk for member, _access in interview.round_members()}
    users = [
        member
        for member in eligible_colleagues(user, public_ids, field='users')
        if member.pk not in current
    ]
    if len(current) - 1 + len(users) > MAX_ROUND_MEMBERS:
        raise ValidationError(
            {
                'users': _('Mỗi vòng mời tối đa %(count)s người phỏng vấn và người chấm.')
                % {'count': MAX_ROUND_MEMBERS}
            }
        )
    interview.evaluators.add(*users)
    # Buổi đã kết thúc thì mời chấm ngay; chưa thì lời mời đi cùng lúc buổi kết thúc.
    if users and timezone.now() >= interview.ends_at:
        notify_review_request(interview, users, kind='invited', actor=user)
    return users


@transaction.atomic
def create_round_review_link(user, public_id, data):
    """Link cho người không có tài khoản: đọc CV trước buổi, chấm sau buổi trên cùng link."""
    interview = _organizer_interview(
        user, public_id, 'invite_reviewers', _('Vòng này không còn mời đánh giá được.')
    )
    active = ApplicationReviewLink.objects.filter(
        interview=interview, revoked_at__isnull=True, expires_at__gt=timezone.now()
    ).count()
    if active >= MAX_ROUND_REVIEW_LINKS:
        raise ValidationError(
            {
                'detail': _('Mỗi vòng có tối đa %(count)s link đánh giá còn hiệu lực.')
                % {'count': MAX_ROUND_REVIEW_LINKS}
            }
        )
    try:
        return create_review_link(
            interview.application,
            actor=user,
            reviewer_name=data['reviewer_name'],
            message=data.get('message', ''),
            email=data.get('email', ''),
            interview=interview,
        )
    except ReviewNotShareable as error:
        raise ValidationError({'detail': str(error)}) from error


@transaction.atomic
def revoke_round_review_link(user, public_id, link_public_id):
    interview, access = _locked(user, public_id)
    if access != InterviewAccess.ORGANIZER:
        raise PermissionDenied(_('Chỉ người tổ chức buổi phỏng vấn làm được việc này.'))
    link = ApplicationReviewLink.objects.filter(
        interview=interview, public_id=link_public_id
    ).first()
    if link is None:
        raise NotFound
    if link.revoked_at is None:
        link.revoked_at = timezone.now()
        link.save(update_fields=['revoked_at'])
    return link


def _reminded_recently(user, interview, now):
    return EmployerNotification.objects.filter(
        recipient=user,
        event_type=EmployerNotification.EventType.INTERVIEW_REVIEW_REQUESTED,
        dedupe_key__contains=f':{interview.public_id}:{user.pk}:',
        created_at__gt=now - REMIND_COOLDOWN,
    ).exists()


@transaction.atomic
def remind_reviewer(user, public_id, *, member=None, link=None):
    """Nhắc một thành viên (thông báo) hoặc một người ngoài có email chưa chấm."""
    interview = _organizer_interview(
        user, public_id, 'proxy_review', _('Chỉ nhắc được sau khi buổi phỏng vấn kết thúc.')
    )
    now = timezone.now()
    cooldown = _('Người này vừa được nhắc trong 24 giờ qua.')
    if member:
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
            raise ValidationError({'detail': cooldown})
        notify_review_request(
            interview, [target], kind='reminder', actor=user, stamp=f'{now:%Y%m%d%H%M%S}'
        )
        return
    item = (
        ApplicationReviewLink.objects.select_for_update()
        .filter(
            interview=interview,
            public_id=link or '',
            revoked_at__isnull=True,
            expires_at__gt=now,
        )
        .exclude(email='')
        .first()
    )
    if item is None or hasattr(item, 'review'):
        raise NotFound
    last = max(filter(None, (item.emailed_at, item.reminded_at)), default=None)
    if last and last > now - REMIND_COOLDOWN:
        raise ValidationError({'detail': cooldown})
    item.reminded_at = now
    item.save(update_fields=['reminded_at'])
    enqueue_review_link_email(item, reminder=True)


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
        .prefetch_related('interviewers', 'evaluators')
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
        links = ApplicationReviewLink.objects.filter(
            Q(reminded_at__isnull=True) | Q(reminded_at__lte=now - REMIND_COOLDOWN),
            interview=interview,
            revoked_at__isnull=True,
            expires_at__gt=now,
            review__isnull=True,
        ).exclude(email='')
        for link in links:
            ApplicationReviewLink.objects.filter(pk=link.pk).update(reminded_at=now)
            enqueue_review_link_email(link, reminder=True)
        sent += 1
    return sent
