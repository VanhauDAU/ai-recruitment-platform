"""Dữ liệu trả cho client, dùng chung bởi REST và sự kiện socket.

Một nơi dựng payload nên tin đẩy qua socket không bao giờ chứa nhiều hơn thứ REST
đã cho người nhận đọc (ADR-0032, quyết định 3).
"""

from django.utils import timezone
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy

from apps.applications.models import Application
from apps.employers.models import recruiter_on_duty
from apps.jobs.services import salary_text
from common.storage.media import media_url_from_value

from ..domain import CANDIDATE_RESCHEDULE_LEAD, InterviewAccess, Role
from ..models import InterviewAppointment, Message

CANDIDATE_STATUS_LABELS = {
    Application.Status.SUBMITTED: gettext_lazy('Đã nộp hồ sơ'),
    Application.Status.VIEWED: gettext_lazy('Nhà tuyển dụng đã xem hồ sơ'),
    Application.Status.SHORTLISTED: gettext_lazy('Hồ sơ phù hợp'),
    Application.Status.INTERVIEWED: gettext_lazy('Mời phỏng vấn'),
    Application.Status.ACCEPTED: gettext_lazy('Trúng tuyển'),
    Application.Status.REJECTED: gettext_lazy('Chưa phù hợp'),
    Application.Status.WITHDRAWN: gettext_lazy('Đã rút hồ sơ'),
}


def _province_names(job):
    names = []
    for workplace in job.job_locations.all():
        province = workplace.location.parent or workplace.location
        if province.name not in names:
            names.append(province.name)
    return names


def job_card(job):
    """Thẻ tin hiện tại (đầu hội thoại, cột ngữ cảnh); cần ``job_locations`` đã nạp."""
    return {
        'public_id': job.public_id,
        'title': job.title,
        'slug': job.slug,
        'salary_text': str(salary_text(job)),
        'location_text': ', '.join(_province_names(job)),
        'stopped': job.stopped_at is not None,
    }


def job_snapshot(job):
    """Ảnh chụp thẻ tin lúc gửi, lưu vào ``Message.payload``."""
    return {**job_card(job), 'company_name': job.company.company_name}


def _application(application, role, visible_status):
    if application is None:
        return None
    status = visible_status if role == Role.CANDIDATE else application.status
    label = (
        str(CANDIDATE_STATUS_LABELS[status])
        if role == Role.CANDIDATE
        else str(Application.Status(status).label)
    )
    return {'public_id': application.public_id, 'status': status, 'status_label': label}


def present_conversation(
    conversation, role, *, application=None, visible_status=None, lock='', limit_remaining=None
):
    job = conversation.job
    company = conversation.company
    if role == Role.CANDIDATE:
        counterpart = {
            'name': company.company_name,
            'avatar_url': media_url_from_value(company.logo_url) or None,
        }
    else:
        candidate = conversation.candidate
        counterpart = {
            'name': candidate.full_name or _('Ứng viên'),
            'avatar_url': media_url_from_value(candidate.avatar_url) or None,
        }
    peer = Role.RECRUITER if role == Role.CANDIDATE else Role.CANDIDATE
    last = None
    if conversation.last_message_at:
        last = {
            'preview': conversation.last_message_preview,
            'kind': conversation.last_message_kind,
            'sender_role': conversation.last_sender_role,
            'created_at': conversation.last_message_at,
        }
    return {
        'public_id': conversation.public_id,
        'my_role': str(role),
        'job': job_card(job),
        'company': {
            'public_id': company.public_id,
            'name': company.company_name,
            'logo_url': media_url_from_value(company.logo_url) or None,
        },
        'counterpart': counterpart,
        'application': _application(application, role, visible_status),
        'last_message': last,
        'last_message_at': conversation.last_message_at,
        'last_seq': conversation.last_seq,
        'unread_count': conversation.unread(role),
        'peer_last_read_seq': conversation.last_read_seq(peer),
        'blocked_by_me': conversation.blocked_by(role),
        'can_send': not lock,
        'locked_reason': str(lock),
        'candidate_limit_remaining': limit_remaining,
        'created_at': conversation.created_at,
    }


def _interview_fields(interview, now):
    """Phần chung của mọi cách trình bày một buổi hẹn (thẻ chat, trang lịch hai phía)."""
    return {
        'public_id': interview.public_id,
        'round_name': interview.round_name,
        'starts_at': interview.starts_at,
        'ends_at': interview.ends_at,
        'ended_early': interview.ended_at is not None,
        'duration_minutes': interview.duration_minutes,
        'mode': interview.mode,
        'location': interview.location,
        'meeting_url': interview.meeting_url,
        'note': interview.note,
        'status': interview.status,
        'display_status': str(interview.display_status(now)),
        'candidate_note': interview.candidate_note,
        'responded_at': interview.responded_at,
    }


def _person(user):
    """Đồng nghiệp trong buổi: tên, chức danh và email để biết rõ là ai (cùng công ty)."""
    profile = getattr(user, 'recruiter_profile', None)
    return {
        'public_id': user.public_id,
        'name': user.full_name or user.email,
        'email': user.email,
        'position': profile.position_title if profile else '',
    }


def _candidate_may_reschedule(interview, now):
    """Ứng viên đã nhận lịch vẫn xin đổi giờ được, trước giờ hẹn ít nhất 2 giờ."""
    return (
        interview.status == InterviewAppointment.Status.ACCEPTED
        and interview.starts_at - now >= CANDIDATE_RESCHEDULE_LEAD
    )


def _recruiter_actions(interview, now):
    """Thao tác của người tổ chức, chung cho thẻ chat, drawer hồ sơ và trang lịch.

    Ứng viên xin đổi giờ (hoặc NTD tự đổi trước giờ hẹn) thì mở form với chi tiết cũ;
    qua giờ hẹn đã nhận thì NTD ra kết quả (Trúng tuyển / Không phù hợp).
    """
    ended = now >= interview.ends_at
    active = interview.status in (
        InterviewAppointment.Status.PROPOSED,
        InterviewAppointment.Status.RESCHEDULE_REQUESTED,
        InterviewAppointment.Status.ACCEPTED,
    )
    application = interview.application
    last_round_over = (
        application.interview_ended_at is None or now >= application.interview_ended_at
    )
    return {
        'cancel': active and not ended,
        'reschedule': active and not ended,
        'edit': active and not ended,
        'decide': ended
        and interview.status == InterviewAppointment.Status.ACCEPTED
        and application.status == Application.Status.INTERVIEWED
        and last_round_over,
    }


NO_RECRUITER_ACTIONS = dict.fromkeys(('cancel', 'reschedule', 'edit', 'decide'), False)
ROUND_ACTIONS = ('end', 'review', 'invite_reviewers', 'proxy_review')


def _calendar_access(interview, viewer):
    """Queryset trang lịch đã giới hạn quyền xem: không phải thành viên thì là owner."""
    for member, access in interview.round_members():
        if member.pk == viewer.pk:
            return access
    return InterviewAccess.COMPANY


def _review_state(interview):
    """Có khi queryset đã gắn ``with_review_state`` (trang lịch, lịch sử vòng)."""
    if not hasattr(interview, 'review_count'):
        return None
    return {'count': interview.review_count, 'mine': interview.my_review}


def present_calendar_interview(interview, viewer, now=None):
    """Buổi hẹn trên trang lịch NTD.

    Chỉ người tổ chức (người đăng tin) thấy email ứng viên, mã hồ sơ, hội thoại và các
    thao tác với lịch; HR khác xem cả công ty nhận bản rút gọn, chỉ đọc, kèm cờ ``organizer_unavailable`` khi
    người tổ chức đã rời công ty hoặc bị khóa (cần bàn giao, ADR-0043).
    """
    now = now or timezone.now()
    conversation = interview.conversation
    organizer = conversation.job.posted_by
    access = _calendar_access(interview, viewer)
    is_organizer = access == InterviewAccess.ORGANIZER
    candidate = conversation.candidate
    return {
        **_interview_fields(interview, now),
        'internal_note': interview.internal_note,
        'access': str(access),
        'candidate': {
            'name': candidate.full_name or _('Ứng viên'),
            'public_id': candidate.public_id if is_organizer else None,
            'email': candidate.email if is_organizer else None,
        },
        'job': {'public_id': conversation.job.public_id, 'title': conversation.job.title},
        'organizer': _person(organizer) if organizer else None,
        'organizer_unavailable': not recruiter_on_duty(organizer, conversation.company_id),
        'reviewers': [
            {
                'name': link.reviewer_name,
                'email': link.email if is_organizer else None,
                'reviewed': hasattr(link, 'review'),
            }
            for link in interview.live_links
        ],
        'reviews': _review_state(interview),
        'application_public_id': interview.application.public_id if is_organizer else None,
        'application_status': interview.application.status if is_organizer else None,
        'conversation_public_id': conversation.public_id if is_organizer else None,
        'actions': {
            **(_recruiter_actions(interview, now) if is_organizer else NO_RECRUITER_ACTIONS),
            **interview.round_actions(access, now),
        },
    }


def present_candidate_interview(interview, now=None):
    now = now or timezone.now()
    conversation = interview.conversation
    company = conversation.company
    return {
        **_interview_fields(interview, now),
        'job': {
            'public_id': conversation.job.public_id,
            'title': conversation.job.title,
            'slug': conversation.job.slug,
        },
        'company': {
            'name': company.company_name,
            'logo_url': media_url_from_value(company.logo_url) or None,
        },
        'conversation_public_id': conversation.public_id,
        'actions': {
            'respond': interview.status == InterviewAppointment.Status.PROPOSED
            and interview.starts_at > now,
            'request_reschedule': _candidate_may_reschedule(interview, now),
        },
    }


def _interview(interview, role):
    if interview is None:
        return None
    now = timezone.now()
    is_recruiter = role == Role.RECRUITER
    actions = (
        {
            **_recruiter_actions(interview, now),
            **interview.round_actions(InterviewAccess.ORGANIZER, now),
        }
        if is_recruiter
        else {**NO_RECRUITER_ACTIONS, **dict.fromkeys(ROUND_ACTIONS, False)}
    )
    return {
        **_interview_fields(interview, now),
        'ended': now >= interview.ends_at,
        'actions': {
            **actions,
            'respond': role == Role.CANDIDATE
            and interview.status == InterviewAppointment.Status.PROPOSED
            and interview.starts_at > now,
            'request_reschedule': role == Role.CANDIDATE
            and _candidate_may_reschedule(interview, now),
        },
        'application_public_id': interview.application.public_id if is_recruiter else None,
        'internal_note': interview.internal_note if is_recruiter else None,
    }


def present_message(message, role):
    kind = message.kind
    payload = message.payload or {}
    recalled = message.recalled_at is not None
    erased = message.erased_at is not None or recalled
    has_file = bool(message.attachment_key) and not erased
    peer = Role.RECRUITER if role == Role.CANDIDATE else Role.CANDIDATE
    reactable = kind != Message.Kind.SYSTEM and not erased
    return {
        'public_id': message.public_id,
        'seq': message.seq,
        'client_id': str(message.client_id) if message.client_id else None,
        'kind': kind,
        'sender_role': message.sender_role,
        'mine': message.sender_role == role and kind != Message.Kind.SYSTEM,
        'body': '' if erased else message.body,
        'erased': message.erased_at is not None,
        'recalled': recalled,
        'created_at': message.created_at,
        'my_reaction': message.reaction(role) if reactable else '',
        'peer_reaction': message.reaction(peer) if reactable else '',
        'job': payload.get('job') if kind == Message.Kind.JOB and not erased else None,
        'cv': (
            {
                'title': payload.get('cv_title', ''),
                'cv_type': payload.get('cv_type', ''),
                'has_file': bool(message.cv_version_id and message.cv_version.source_file_key),
            }
            if kind == Message.Kind.CV and not erased
            else None
        ),
        'file': (
            {
                'name': message.attachment_name,
                'content_type': message.attachment_type,
                'size': message.attachment_size,
            }
            if kind in (Message.Kind.FILE, Message.Kind.IMAGE) and has_file
            else None
        ),
        'interview': _interview(message.interview, role)
        if kind == Message.Kind.INTERVIEW
        else None,
        'system': (
            {'event': payload.get('event', ''), 'actor_role': payload.get('actor_role', 'system')}
            if kind == Message.Kind.SYSTEM
            else None
        ),
    }
