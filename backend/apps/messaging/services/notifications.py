"""Chuông và email của ProCV Connect.

Email không bao giờ chứa nội dung tin nhắn (ADR-0032, quyết định 8): chỉ số tin
mới, tên công ty và vị trí, kèm liên kết mở hội thoại trong sản phẩm.
"""

import logging
from datetime import UTC

from django.conf import settings
from django.db import transaction
from django.utils import timezone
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


INTERVIEWER_MESSAGES = {
    'assigned': _lazy(
        '%(actor)s mời bạn phỏng vấn ứng viên %(candidate)s, vị trí %(job)s, lúc %(time)s.'
    ),
    'updated': _lazy('Địa điểm hoặc link buổi phỏng vấn %(candidate)s (%(job)s) đã thay đổi.'),
    'cancelled': _lazy('Buổi phỏng vấn %(candidate)s (%(job)s) lúc %(time)s đã bị hủy.'),
    'accept': _lazy('Ứng viên %(candidate)s đã nhận lịch phỏng vấn lúc %(time)s (%(job)s).'),
    'decline': _lazy('Ứng viên %(candidate)s đã từ chối lịch phỏng vấn (%(job)s).'),
    'reschedule': _lazy('Ứng viên %(candidate)s đề nghị đổi giờ phỏng vấn (%(job)s).'),
}


def on_duty(users, interview):
    """Chỉ người còn ở công ty của buổi hẹn và tài khoản còn hoạt động (ADR-0043)."""
    company_id = interview.conversation.company_id
    return [user for user in users if recruiter_on_duty(user, company_id)]


def notify_interviewers(interview, users, *, event, actor=None):
    """Báo đồng nghiệp được mời phỏng vấn; họ xem buổi hẹn trên trang lịch phỏng vấn."""
    conversation = interview.conversation
    event_type = (
        EmployerNotification.EventType.INTERVIEW_ASSIGNED
        if event == 'assigned'
        else EmployerNotification.EventType.INTERVIEW_UPDATED
    )
    for user in on_duty(users, interview):
        with recipient_language(user):
            message = str(INTERVIEWER_MESSAGES[event]) % {
                'actor': (actor.full_name or actor.email) if actor else '',
                'candidate': conversation.candidate.full_name or _('ứng viên'),
                'job': conversation.job.title,
                'time': _time_text(interview.starts_at),
            }
        emit_employer_event(
            recipient=user,
            event_type=event_type,
            dedupe_key=(
                f'interviewer-{event}:{interview.public_id}:{user.pk}:{interview.ics_sequence}'
            ),
            message=message,
            actor=actor,
            subject_public_id=interview.public_id,
            action_path=interview_path(interview, None),
        )


def notify_member_left(interview, organizer, member):
    """Người phỏng vấn rời công ty: người tổ chức biết để mời người khác."""
    conversation = interview.conversation
    with recipient_language(organizer):
        message = _(
            '%(member)s đã rời công ty nên không còn phỏng vấn %(candidate)s (%(job)s) lúc '
            '%(time)s. Hãy mời người khác nếu cần.'
        ) % {
            'member': member.full_name or member.email,
            'candidate': conversation.candidate.full_name or _('ứng viên'),
            'job': conversation.job.title,
            'time': _time_text(interview.starts_at),
        }
    emit_employer_event(
        recipient=organizer,
        event_type=EmployerNotification.EventType.INTERVIEW_UPDATED,
        dedupe_key=f'interviewer-left:{interview.public_id}:{member.pk}',
        message=message,
        subject_public_id=interview.public_id,
        action_path=interview_path(interview, Role.RECRUITER),
    )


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


def enqueue_interview_calendar(interview, *, cancelled=False, recipients=None):
    """Gửi tệp .ics sau khi transaction ghi xong; lỗi hàng đợi không chặn thao tác."""
    interview_id = interview.pk
    recipient_ids = [user.pk for user in recipients] if recipients is not None else None

    def enqueue():
        from ..tasks import send_interview_calendar

        try:
            send_interview_calendar.delay(
                interview_id, cancelled=cancelled, recipient_ids=recipient_ids
            )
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
    organizer = [(recruiter, Role.RECRUITER)] if recruiter else []
    people = [*organizer, *((user, None) for user in interview.interviewers.all())]
    company_id = conversation.company_id
    for user, role in [item for item in people if recruiter_on_duty(item[0], company_id)]:
        with recipient_language(user):
            message = _('Sắp đến giờ phỏng vấn vị trí %(job)s (%(time)s).') % {
                'job': conversation.job.title,
                'time': _time_text(interview.starts_at),
            }
        emit_employer_event(
            recipient=user,
            event_type=EmployerNotification.EventType.INTERVIEW_REMINDER,
            dedupe_key=f'interview-reminder-{hours}h:{interview.public_id}:{user.pk}',
            message=message,
            subject_public_id=interview.public_id,
            metadata={'application_public_id': interview.application.public_id} if role else None,
            action_path=interview_path(interview, None),
        )


def interview_ics(interview, *, cancelled=False):
    """Tệp iCalendar của buổi hẹn; cùng UID qua mọi lần cập nhật, hủy thì METHOD:CANCEL."""

    def stamp(value):
        return value.astimezone(UTC).strftime('%Y%m%dT%H%M%SZ')

    def escape(text):
        return (
            str(text)
            .replace('\\', '\\\\')
            .replace(';', '\\;')
            .replace(',', '\\,')
            .replace('\n', '\\n')
        )

    conversation = interview.conversation
    end = interview.ends_at
    where = interview.meeting_url or interview.location
    title = interview.round_name or _('Phỏng vấn')
    lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//ProCV//ProCV Connect//VI',
        f'METHOD:{"CANCEL" if cancelled else "PUBLISH"}',
        'BEGIN:VEVENT',
        f'UID:{interview.public_id}@procv',
        f'SEQUENCE:{interview.ics_sequence + (1 if cancelled else 0)}',
        f'DTSTAMP:{stamp(timezone.now())}',
        f'DTSTART:{stamp(interview.starts_at)}',
        f'DTEND:{stamp(end)}',
        f'SUMMARY:{escape(f"{title} · {conversation.job.title} · {conversation.company.company_name}")}',
        f'LOCATION:{escape(where)}',
        f'DESCRIPTION:{escape(interview.note)}',
        f'STATUS:{"CANCELLED" if cancelled else "CONFIRMED"}',
        'END:VEVENT',
        'END:VCALENDAR',
    ]
    return '\r\n'.join(lines) + '\r\n'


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


# Template email → mức ưu tiên khi ngân sách email trong ngày cạn dần (mã loại = tên template).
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


def send_interview_calendar(interview, *, cancelled=False, recipient_ids=None):
    """Email kèm tệp .ics cho UV, người tổ chức và người phỏng vấn; trả số email đã gửi.

    Gửi khi UV nhận lịch, khi nơi gặp đổi và khi lịch đã nhận bị hủy hay thay giờ.
    ``recipient_ids`` giới hạn người nhận (người phỏng vấn vừa được thêm).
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
    people += [(None, user) for user in interview.interviewers.all()]
    for role, user in people:
        if recipient_ids is not None and user.pk not in recipient_ids:
            continue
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
