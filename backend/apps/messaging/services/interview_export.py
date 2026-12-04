"""Xuất lịch phỏng vấn ra Excel để gửi người phỏng vấn/quản lý (ADR-0043).

Hai trang tính: "Lịch phỏng vấn" (một dòng một buổi) và "Người đánh giá" (một dòng một
người chấm của buổi). Có người nhận (đồng nghiệp hoặc người ngoài) thì mỗi buổi người xuất
tổ chức có thêm link chấm ngắn của người đó, tạo mới hoặc dùng lại, không gửi email hàng
loạt. Thông tin liên hệ ứng viên và link chấm chỉ có ở buổi người xuất tổ chức.
"""

from collections import defaultdict

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy

from apps.applications.models import ApplicationReview
from apps.applications.services import (
    ReviewLinkRejected,
    active_review_links,
    create_review_link,
    link_url,
)
from common.files.xlsx_report import DATE, LINK, Column, Sheet, build_report_xlsx
from common.portal_paths import employer_app_url
from common.vietnam_time import vietnam_now

from ..domain import InterviewAccess
from ..models import InterviewAppointment

Status = InterviewAppointment.Status

DISPLAY_LABELS = {
    'awaiting': gettext_lazy('Chờ ứng viên xác nhận'),
    'confirmed': gettext_lazy('Đã xác nhận'),
    'ongoing': gettext_lazy('Đang diễn ra'),
    'done': gettext_lazy('Đã diễn ra'),
    'reschedule_requested': gettext_lazy('Ứng viên xin đổi giờ'),
    'declined': gettext_lazy('Ứng viên từ chối'),
    'cancelled': gettext_lazy('Đã hủy'),
    'superseded': gettext_lazy('Đã đổi giờ'),
    'expired': gettext_lazy('Quá giờ chưa trả lời'),
}
MODE_LABELS = {
    'onsite': gettext_lazy('Trực tiếp'),
    'online': gettext_lazy('Trực tuyến'),
    'phone': gettext_lazy('Điện thoại'),
}
ACCESS_LABELS = {
    InterviewAccess.ORGANIZER: gettext_lazy('Người tổ chức'),
    InterviewAccess.INTERVIEWER: gettext_lazy('Người phỏng vấn'),
}


def _name(user):
    return (user.full_name or user.email) if user else ''


def _person(user):
    profile = getattr(user, 'recruiter_profile', None)
    position = profile.position_title if profile else ''
    return f'{_name(user)} – {position}' if position else _name(user)


def _round_numbers(interviews):
    """``{interview_id: N}``: thứ tự vòng như drawer hồ sơ (bỏ lịch đã đổi giờ)."""
    rows = (
        InterviewAppointment.objects.filter(
            application_id__in={item.application_id for item in interviews}
        )
        .exclude(status=Status.SUPERSEDED)
        .order_by('starts_at', 'pk')
        .values_list('pk', 'application_id')
    )
    numbers, seen = {}, defaultdict(int)
    for pk, application_id in rows:
        seen[application_id] += 1
        numbers[pk] = seen[application_id]
    return numbers


def _round_label(interview, numbers):
    number = numbers.get(interview.pk)
    base = _('Vòng %(number)s') % {'number': number} if number else _('Phỏng vấn')
    return f'{base} · {interview.round_name}' if interview.round_name else base


def _summary_text(reviews, total):
    if not total and not reviews:
        return ''
    parts = [
        _('%(done)s/%(total)s đã chấm') % {'done': len(reviews), 'total': max(total, len(reviews))}
    ]
    for value, label in ApplicationReview.Recommendation.choices:
        count = sum(review.recommendation == value for review in reviews)
        if count:
            parts.append(f'{count} {label}')
    ratings = [review.rating for review in reviews if review.rating]
    if ratings:
        parts.append(f'★{sum(ratings) / len(ratings):.1f}'.replace('.', ','))
    return ' · '.join(parts)


def _recipient_link(user, interview, recipient):
    """Link chấm của người nhận cho một buổi người xuất tổ chức; '' khi không tạo được."""
    colleague = recipient.get('user')
    if colleague is not None and any(
        member.pk == colleague.pk for member in interview.interviewers.all()
    ):
        # Người phỏng vấn chấm ngay trong ProCV.
        return employer_app_url(f'/lich-phong-van?itv={interview.public_id}&review=1')
    if colleague is None:
        name, email = recipient['name'], recipient.get('email', '')
        matches = active_review_links(interview=interview, recipient__isnull=True)
        existing = (
            matches.filter(email=email.lower()) if email else matches.filter(reviewer_name=name)
        ).first()
        if existing is not None and existing.token_nonce:
            return link_url(existing)
    try:
        link, _raw, _created = create_review_link(
            interview.application,
            actor=user,
            interview=interview,
            recipient=colleague,
            reviewer_name=recipient.get('name', ''),
            email=recipient.get('email', ''),
            notify=False,
        )
    except ReviewLinkRejected:
        return ''
    return link_url(link)


@transaction.atomic
def build_interview_schedule(user, interviews, *, recipient=None, meta=(), now=None):
    """Tệp .xlsx của các buổi ``interviews`` (đã lọc theo quyền xem của ``user``).

    ``recipient``: ``{'user': User}`` hoặc ``{'name', 'email'}``; mỗi buổi người xuất tổ chức
    còn mời chấm được thì có link chấm của người đó.
    """
    now = now or timezone.now()
    interviews = list(interviews)
    numbers = _round_numbers(interviews)
    reviews_by_round = defaultdict(list)
    for review in ApplicationReview.objects.filter(interview__in=interviews).select_related(
        'author', 'link'
    ):
        reviews_by_round[review.interview_id].append(review)
    links_by_round = defaultdict(list)
    for link in (
        active_review_links(interview__in=interviews)
        .select_related('review', 'recipient')
        .order_by('created_at', 'pk')
    ):
        links_by_round[link.interview_id].append(link)

    schedule, reviewers = [], []
    for interview in interviews:
        members = interview.round_members()
        # Queryset đã giới hạn theo quyền xem: không là thành viên thì là owner công ty.
        access = next(
            (role for member, role in members if member.pk == user.pk), InterviewAccess.COMPANY
        )
        organizer = access == InterviewAccess.ORGANIZER
        sees_reviews = access in (InterviewAccess.ORGANIZER, InterviewAccess.COMPANY)
        application = interview.application
        candidate = interview.conversation.candidate
        start = vietnam_now(interview.starts_at)
        end = vietnam_now(interview.ends_at)
        label = _round_label(interview, numbers)
        reviews = reviews_by_round[interview.pk]
        links = links_by_round[interview.pk]
        recipient_url = ''
        if (
            recipient
            and organizer
            and interview.round_actions(InterviewAccess.ORGANIZER, now)['invite_reviewers']
        ):
            recipient_url = _recipient_link(user, interview, recipient)
        contact = (
            ' · '.join(
                filter(
                    None,
                    (application.contact_email or candidate.email, application.contact_phone),
                )
            )
            if organizer
            else ''
        )
        place = interview.meeting_url if interview.mode == 'online' else interview.location
        schedule.append(
            (
                start.date(),
                f'{start:%H:%M}–{end:%H:%M}',
                candidate.full_name or _('Ứng viên'),
                contact,
                interview.conversation.job.title,
                label,
                str(MODE_LABELS.get(interview.mode, interview.mode)),
                place or '',
                _person(interview.conversation.job.posted_by),
                ', '.join(_person(member) for member in interview.interviewers.all()),
                str(DISPLAY_LABELS.get(str(interview.display_status(now)), '')),
                _summary_text(reviews, len(members) + len(links)) if sees_reviews else '',
                recipient_url,
            )
        )
        if not sees_reviews:
            continue
        common = (start.date(), f'{start:%H:%M}', candidate.full_name or _('Ứng viên'), label)
        member_reviews = {
            review.author_id: review
            for review in reviews
            if review.source == ApplicationReview.Source.MEMBER
        }
        for member, member_access in members:
            reviewers.append(
                _reviewer_row(
                    common,
                    _name(member),
                    str(ACCESS_LABELS[member_access]),
                    member.email,
                    member_reviews.get(member.pk),
                    pending=_('Chưa chấm'),
                    url='',
                )
            )
        for link in links:
            reviewers.append(
                _reviewer_row(
                    common,
                    link.reviewer_name,
                    _('Đồng nghiệp') if link.recipient_id else _('Người ngoài'),
                    link.email,
                    getattr(link, 'review', None),
                    pending=_('Chưa chấm'),
                    url=link_url(link) if organizer and link.token_nonce else '',
                )
            )
        for review in reviews:
            if review.source == ApplicationReview.Source.PROXY:
                reviewers.append(
                    _reviewer_row(
                        common, review.reviewer_name, _('HR nhập thay'), '', review, '', ''
                    )
                )

    title = _('Lịch phỏng vấn')
    return build_report_xlsx(
        [
            Sheet(
                name=title,
                title=title,
                meta=list(meta),
                columns=[
                    Column(_('Ngày'), DATE),
                    Column(_('Giờ')),
                    Column(_('Ứng viên')),
                    Column(_('Liên hệ')),
                    Column(_('Vị trí')),
                    Column(_('Vòng')),
                    Column(_('Hình thức')),
                    Column(_('Địa điểm / link họp')),
                    Column(_('Người tổ chức')),
                    Column(_('Người phỏng vấn')),
                    Column(_('Trạng thái')),
                    Column(_('Đánh giá')),
                    Column(_('Link chấm'), LINK),
                ],
                rows=schedule,
                note=_(
                    'Link chấm là link cá nhân: người nhận đọc CV và gửi phiếu từ lúc buổi bắt đầu. '
                    'Không chuyển tiếp link cho người khác.'
                )
                if recipient
                else '',
            ),
            Sheet(
                name=_('Người đánh giá'),
                title=_('Người đánh giá theo buổi'),
                meta=list(meta),
                columns=[
                    Column(_('Ngày'), DATE),
                    Column(_('Giờ')),
                    Column(_('Ứng viên')),
                    Column(_('Vòng')),
                    Column(_('Người chấm')),
                    Column(_('Vai trò')),
                    Column('Email'),
                    Column(_('Tình trạng')),
                    Column(_('Đề xuất')),
                    Column(_('Sao')),
                    Column(_('Link chấm'), LINK),
                ],
                rows=reviewers,
            ),
        ]
    )


def _reviewer_row(common, name, role, email, review, pending, url):
    return (
        *common,
        name,
        role,
        email,
        _('Đã chấm') if review else pending,
        review.get_recommendation_display() if review else '',
        f'{review.rating}/5' if review and review.rating else '',
        url,
    )
