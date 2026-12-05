"""Chuông và email của ProCV Connect.

Email không bao giờ chứa nội dung tin nhắn (ADR-0032, quyết định 8): chỉ số tin
mới, tên công ty và vị trí, kèm liên kết mở hội thoại trong sản phẩm.
"""

import logging

from django.conf import settings
from django.db import transaction
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy as _lazy

from apps.accounts.services import is_account_accessible
from apps.applications.services import review_stage_path
from apps.candidates.models import CandidateNotification
from apps.candidates.services import emit_candidate_notification
from apps.employers.models import EmployerNotification, recruiter_on_duty
from apps.employers.selectors import email_company_card
from apps.employers.services import emit_employer_event
from apps.sitecontent.selectors import (
    business_emails_enabled,
    email_brand_context,
    email_sender,
    render_email,
)
from common.email import EmailPriority, send_html_email
from common.i18n import recipient_language
from common.ics import calendar_event
from common.portal_paths import employer_app_path
from common.vietnam_time import vietnam_now

from ..domain import Role

logger = logging.getLogger(__name__)

CANDIDATE_CONNECT_PATH = '/procv-connect'
EMPLOYER_CONNECT_PATH = employer_app_path('/procv-connect')
CANDIDATE_INTERVIEWS_PATH = '/tai-khoan/lich-phong-van'
EMPLOYER_INTERVIEWS_PATH = employer_app_path('/lich-phong-van')
EMPLOYER_APPLICATIONS_PATH = employer_app_path('/ho-so-ung-tuyen')
CANDIDATE_EMAIL_SETTINGS_PATH = '/tai-khoan/cai-dat-nhan-email'
EMPLOYER_EMAIL_SETTINGS_PATH = employer_app_path('/thong-bao')


def conversation_path(conversation, role):
    base = CANDIDATE_CONNECT_PATH if role == Role.CANDIDATE else EMPLOYER_CONNECT_PATH
    return f'{base}/{conversation.public_id}'


def conversation_url(conversation, role):
    origin = settings.FRONTEND_URL if role == Role.CANDIDATE else settings.EMPLOYER_FRONTEND_URL
    return f'{origin.rstrip("/")}{conversation_path(conversation, role)}'


def interview_path(interview, role):
    """Nơi xử lý một buổi hẹn: UV ở trang lịch của mình, người tổ chức ở tab Phỏng vấn của
    hồ sơ, người phỏng vấn được mời ở trang lịch phỏng vấn."""
    if role == Role.CANDIDATE:
        return f'{CANDIDATE_INTERVIEWS_PATH}?itv={interview.public_id}'
    if role == Role.RECRUITER:
        return (
            f'{EMPLOYER_APPLICATIONS_PATH}?application={interview.application.public_id}'
            '&tab=interviews'
        )
    return f'{EMPLOYER_INTERVIEWS_PATH}?itv={interview.public_id}'


def interview_url(interview, role):
    origin = settings.FRONTEND_URL if role == Role.CANDIDATE else settings.EMPLOYER_FRONTEND_URL
    return f'{origin.rstrip("/")}{interview_path(interview, role)}'


def _time_text(value):
    return vietnam_now(value).strftime('%H:%M %d/%m/%Y')


def _context(conversation):
    return {
        'company_name': conversation.company.company_name,
        'job_title': conversation.job.title,
    }


def notify_candidate_interview(conversation, interview, *, scheduled):
    event = (
        CandidateNotification.EventType.INTERVIEW_SCHEDULED
        if scheduled
        else CandidateNotification.EventType.INTERVIEW_UPDATED
    )
    emit_candidate_notification(
        recipient=conversation.candidate,
        event_type=event,
        dedupe_key=f'{event}:{interview.public_id}:{interview.status}:{interview.ics_sequence}',
        context=_context(conversation),
        metadata={
            'application_public_id': interview.application.public_id,
            'company_public_id': conversation.company.public_id,
        },
        action_path=interview_path(interview, Role.CANDIDATE),
    )


def notify_recruiter_interview(conversation, interview, action):
    recruiter = conversation.job.posted_by
    with recipient_language(recruiter):
        message = {
            'accept': _('Ứng viên đã nhận lịch phỏng vấn vị trí %(job)s.'),
            'decline': _('Ứng viên đã từ chối lịch phỏng vấn vị trí %(job)s.'),
            'reschedule': _('Ứng viên đề nghị đổi giờ phỏng vấn vị trí %(job)s.'),
        }[action] % {'job': conversation.job.title}
        emit_employer_event(
            recipient=recruiter,
            event_type=EmployerNotification.EventType.INTERVIEW_RESPONDED,
            dedupe_key=f'interview-{action}:{interview.public_id}:{interview.responded_at:%s}',
            message=message,
            subject_public_id=interview.public_id,
            metadata={'application_public_id': interview.application.public_id},
            action_path=interview_path(interview, Role.RECRUITER),
        )
    if action == 'accept':
        enqueue_interview_calendar(interview)


def interview_review_path(interview):
    """Mọi thành viên chấm từ trang lịch; người tổ chức được mở drawer hồ sơ tại đó."""
    return f'{EMPLOYER_INTERVIEWS_PATH}?itv={interview.public_id}&review=1'


REVIEW_REQUEST_MESSAGES = {
    'ended': _lazy('Buổi phỏng vấn %(candidate)s (%(job)s) đã kết thúc, mời bạn đánh giá.'),
    'invited': _lazy(
        '%(actor)s mời bạn đánh giá buổi phỏng vấn %(candidate)s (%(job)s) lúc %(time)s.'
    ),
    'reminder': _lazy('Nhắc: bạn chưa đánh giá buổi phỏng vấn %(candidate)s (%(job)s).'),
}


def notify_review_request(interview, users, *, kind, actor=None, stamp=''):
    """Mời hoặc nhắc thành viên chấm một vòng; ``stamp`` khác nhau thì là lần nhắc mới."""
    conversation = interview.conversation
    for user in users:
        with recipient_language(user):
            message = str(REVIEW_REQUEST_MESSAGES[kind]) % {
                'actor': (actor.full_name or actor.email) if actor else '',
                'candidate': conversation.candidate.full_name or _('ứng viên'),
                'job': conversation.job.title,
                'time': _time_text(interview.starts_at),
            }
        emit_employer_event(
            recipient=user,
            event_type=EmployerNotification.EventType.INTERVIEW_REVIEW_REQUESTED,
            dedupe_key=f'interview-review-{kind}:{interview.public_id}:{user.pk}:{stamp}',
            message=message,
            actor=actor,
            subject_public_id=interview.public_id,
            action_path=interview_review_path(interview),
        )


def notify_review_submitted(interview, review, author):
    """Báo người tổ chức khi đồng nghiệp gửi phiếu (lần đầu) cho một vòng."""
    organizer = interview.conversation.job.posted_by
    if organizer is None or organizer.pk == author.pk:
        return
    conversation = interview.conversation
    with recipient_language(organizer):
        message = _(
            '%(reviewer)s đã đánh giá "%(recommendation)s" buổi phỏng vấn %(candidate)s (%(job)s).'
        ) % {
            'reviewer': author.full_name or author.email,
            'recommendation': review.get_recommendation_display(),
            'candidate': conversation.candidate.full_name or _('ứng viên'),
            'job': conversation.job.title,
        }
        emit_employer_event(
            recipient=organizer,
            event_type=EmployerNotification.EventType.INTERVIEW_REVIEW_SUBMITTED,
            dedupe_key=f'interview-review-submitted:{interview.public_id}:{author.pk}',
            message=message,
            actor=author,
            subject_public_id=interview.public_id,
            metadata={'application_public_id': interview.application.public_id},
            action_path=review_stage_path(interview.application, interview),
        )


def enqueue_interview_calendar(interview, *, cancelled=False):
    """Gửi tệp .ics sau khi transaction ghi xong; lỗi hàng đợi không chặn thao tác."""
    interview_id = interview.pk

    def enqueue():
        from ..tasks import send_interview_calendar

        try:
            send_interview_calendar.delay(interview_id, cancelled=cancelled)
        except Exception:  # noqa: BLE001 - lịch vẫn hiện trong ProCV Connect
            logger.exception('Unable to enqueue interview calendar %s.', interview_id)

    transaction.on_commit(enqueue)


def notify_interview_reminder(interview, *, hours):
    conversation = interview.conversation
    emit_candidate_notification(
        recipient=conversation.candidate,
        event_type=CandidateNotification.EventType.INTERVIEW_REMINDER,
        dedupe_key=f'interview-reminder-{hours}h:{interview.public_id}',
        context=_context(conversation),
        metadata={
            'application_public_id': interview.application.public_id,
            'company_public_id': conversation.company.public_id,
        },
        action_path=interview_path(interview, Role.CANDIDATE),
    )
    recruiter = conversation.job.posted_by
    if recruiter is not None and recruiter_on_duty(recruiter, conversation.company_id):
        with recipient_language(recruiter):
            message = _('Sắp đến giờ phỏng vấn vị trí %(job)s (%(time)s).') % {
                'job': conversation.job.title,
                'time': _time_text(interview.starts_at),
            }
        emit_employer_event(
            recipient=recruiter,
            event_type=EmployerNotification.EventType.INTERVIEW_REMINDER,
            dedupe_key=f'interview-reminder-{hours}h:{interview.public_id}:{recruiter.pk}',
            message=message,
            subject_public_id=interview.public_id,
            metadata={'application_public_id': interview.application.public_id},
            action_path=interview_path(interview, None),
        )


def notify_interview_response_reminder(interview):
    """Nhắc ứng viên trả lời lời mời phỏng vấn (cùng loại thông báo "mời phỏng vấn")."""
    conversation = interview.conversation
    emit_candidate_notification(
        recipient=conversation.candidate,
        event_type=CandidateNotification.EventType.INTERVIEW_SCHEDULED,
        dedupe_key=f'interview-response-reminder:{interview.public_id}',
        context=_context(conversation),
        metadata={
            'application_public_id': interview.application.public_id,
            'company_public_id': conversation.company.public_id,
        },
        action_path=interview_path(interview, Role.CANDIDATE),
    )


def notify_interview_unanswered(interview):
    """Báo người tổ chức một lần: sắp tới giờ mà ứng viên chưa trả lời hoặc chưa có giờ mới.
    Không cần làm gì: quá giờ hẹn hệ thống tự hủy vòng."""
    conversation = interview.conversation
    recruiter = conversation.job.posted_by
    if recruiter is None or not recruiter_on_duty(recruiter, conversation.company_id):
        return
    with recipient_language(recruiter):
        template = (
            _(
                'Ứng viên xin đổi giờ phỏng vấn vị trí %(job)s (%(time)s) nhưng chưa có giờ mới. '
                'Quá giờ hẹn, buổi sẽ tự hủy.'
            )
            if interview.status == 'reschedule_requested'
            else _(
                'Ứng viên chưa trả lời lịch phỏng vấn vị trí %(job)s (%(time)s). '
                'Quá giờ hẹn mà vẫn chưa trả lời, buổi sẽ tự hủy.'
            )
        )
        message = template % {
            'job': conversation.job.title,
            'time': _time_text(interview.starts_at),
        }
    emit_employer_event(
        recipient=recruiter,
        event_type=EmployerNotification.EventType.INTERVIEW_REMINDER,
        dedupe_key=f'interview-unanswered:{interview.public_id}',
        message=message,
        subject_public_id=interview.public_id,
        metadata={'application_public_id': interview.application.public_id},
        action_path=interview_path(interview, Role.RECRUITER),
    )


def interview_ics(interview, *, cancelled=False):
    """Tệp iCalendar của buổi hẹn; cùng UID qua mọi lần cập nhật, hủy thì METHOD:CANCEL."""
    conversation = interview.conversation
    title = interview.round_name or _('Phỏng vấn')
    return calendar_event(
        uid=f'{interview.public_id}@procv',
        sequence=interview.ics_sequence + (1 if cancelled else 0),
        start=interview.starts_at,
        end=interview.ends_at,
        summary=f'{title} · {conversation.job.title} · {conversation.company.company_name}',
        location=interview.meeting_url or interview.location,
        description=interview.note,
        cancelled=cancelled,
    )


def _portal_context(user):
    """Nhãn header, trang chủ và trang cài đặt email theo cổng của người nhận."""
    if user.is_candidate:
        base = settings.FRONTEND_URL.rstrip('/')
        return {
            'header_label': _('Ứng viên'),
            'home_url': f'{base}/',
            'email_settings_url': f'{base}{CANDIDATE_EMAIL_SETTINGS_PATH}',
        }
    base = settings.EMPLOYER_FRONTEND_URL.rstrip('/')
    return {
        'header_label': _('Nhà tuyển dụng'),
        'home_url': f'{base}{employer_app_path("/tong-quan")}',
        'email_settings_url': f'{base}{EMPLOYER_EMAIL_SETTINGS_PATH}',
    }


_EMAIL_PRIORITY = {
    'interview_calendar': EmailPriority.TRANSACTIONAL,
    'unread_messages': EmailPriority.BULK,
}


def _send(recipient, subject, template, context, attachment=None, company=None):
    """``company``: thẻ công ty khi gửi ứng viên thay mặt nhà tuyển dụng (tên người gửi + logo)."""
    with recipient_language(recipient):
        brand = email_brand_context()
        context = {
            **context,
            **_portal_context(recipient),
            'brand': brand,
            'title': subject,
            'company': company,
        }
        text = render_email(f'messaging/email/{template}.txt', context)
        html = render_email(f'messaging/email/{template}.html', context)
        return send_html_email(
            kind=template,
            priority=_EMAIL_PRIORITY[template],
            subject=f'{subject} · {brand["site_name"]}',
            text=text,
            html=html,
            to=recipient.email,
            attachments=[attachment] if attachment else None,
            **email_sender(company['name'] if company else ''),
        )


def _candidate_company(conversation, role):
    """Email gửi ứng viên đứng tên công ty; gửi nhà tuyển dụng vẫn là ProCV."""
    if role != Role.CANDIDATE:
        return None
    return email_company_card(conversation.company.public_id)


def send_interview_calendar(interview, *, cancelled=False):
    """Email kèm tệp .ics cho UV và người tổ chức; trả số email đã gửi.

    Gửi khi UV nhận lịch, khi nơi gặp đổi và khi lịch đã nhận bị hủy hay thay giờ.
    """
    if not business_emails_enabled():
        return 0
    conversation = interview.conversation
    sent = 0
    ics = ('phong-van.ics', interview_ics(interview, cancelled=cancelled), 'text/calendar')
    organizer = conversation.job.posted_by
    people = [(Role.CANDIDATE, conversation.candidate)]
    if organizer:
        people.append((Role.RECRUITER, organizer))
    for role, user in people:
        if not is_account_accessible(user) or not user.email:
            continue
        if role != Role.CANDIDATE and not recruiter_on_duty(user, conversation.company_id):
            continue
        with recipient_language(user):
            subject = (
                _('Đã hủy lịch phỏng vấn vị trí %(job)s')
                if cancelled
                else _('Lịch phỏng vấn vị trí %(job)s')
            ) % {'job': conversation.job.title}
        if _send(
            user,
            subject,
            'interview_calendar',
            {
                **_context(conversation),
                'cancelled': cancelled,
                'round_name': interview.round_name,
                'starts_at_text': _time_text(interview.starts_at),
                'duration_minutes': interview.duration_minutes,
                'where': interview.meeting_url or interview.location,
                'action_url': interview_url(interview, role),
            },
            attachment=ics,
            company=_candidate_company(conversation, role),
        ):
            sent += 1
    return sent


def send_unread_digest(user, role, unread):
    """Một email cho mọi cuộc trò chuyện chưa đọc của ``user``; ``unread``: ``[(cuộc trò chuyện, số
    tin)]``. Một cuộc thì đứng tên công ty (gửi ứng viên) và mở thẳng cuộc đó; nhiều cuộc
    thì liệt kê từng cuộc và mở hộp thư."""
    if not (unread and business_emails_enabled() and is_account_accessible(user) and user.email):
        return False
    total = sum(count for _conversation, count in unread)
    with recipient_language(user):
        items = [
            {
                'sender': _sender_name(conversation, role),
                'job_title': conversation.job.title,
                'count': count,
                'url': conversation_url(conversation, role),
            }
            for conversation, count in unread
        ]
        if len(items) == 1:
            subject = _('Bạn có %(count)s tin nhắn mới từ %(sender)s') % {
                'count': total,
                'sender': items[0]['sender'],
            }
        else:
            subject = _('Bạn có %(count)s tin nhắn mới trong %(conversations)s cuộc trò chuyện') % {
                'count': total,
                'conversations': len(items),
            }
    single = unread[0][0] if len(items) == 1 else None
    return _send(
        user,
        subject,
        'unread_messages',
        {
            'conversations': items,
            'total': total,
            'action_url': items[0]['url'] if single else _connect_inbox_url(role),
        },
        company=_candidate_company(single, role) if single else None,
    )


def _sender_name(conversation, role):
    if role == Role.CANDIDATE:
        return conversation.company.company_name
    return conversation.candidate.full_name or _('Ứng viên')


def _connect_inbox_url(role):
    origin = settings.FRONTEND_URL if role == Role.CANDIDATE else settings.EMPLOYER_FRONTEND_URL
    base = CANDIDATE_CONNECT_PATH if role == Role.CANDIDATE else EMPLOYER_CONNECT_PATH
    return f'{origin.rstrip("/")}{base}'
