"""Hằng số và hàm thuần của ProCV Connect."""

from datetime import timedelta
from enum import StrEnum

MAX_BODY_CHARS = 2000
PREVIEW_CHARS = 140
# Socket chỉ chuyển "đang soạn tin" tối đa một lần mỗi khoảng này cho một hội thoại.
TYPING_MIN_INTERVAL_SECONDS = 3
INTERVIEW_ACTIONS = ('accept', 'decline', 'reschedule')
# Bộ cảm xúc thả vào tin: cố định để không phải kiểm tra emoji tùy ý, hợp ngữ cảnh tuyển dụng.
REACTION_EMOJIS = ('👍', '❤️', '😆', '😮', '😢', '🙏')
# Người gửi thu hồi được tin (với cả hai phía) trong chừng này giây sau khi gửi.
RECALL_WINDOW_SECONDS = 60


class Role(StrEnum):
    CANDIDATE = 'candidate'
    RECRUITER = 'recruiter'
    SYSTEM = 'system'


class LockedReason(StrEnum):
    """Vì sao một bên không gửi được tin; ứng viên chỉ thấy lý do trung lập khi bị chặn."""

    NONE = ''
    UNAVAILABLE = 'unavailable'
    BLOCKED = 'blocked'
    WITHDRAWN = 'withdrawn'
    # Hồ sơ "Không phù hợp" đã báo cho ứng viên: đóng gửi tin, vẫn xem lịch sử; nộp lại thì mở.
    CLOSED = 'closed'
    # Chính mình chặn nhắn tin trong hội thoại (gỡ được); bị bên kia chặn thì thấy UNAVAILABLE.
    BLOCKED_BY_ME = 'blocked_by_me'
    ACCOUNT = 'account'
    DISABLED = 'disabled'


class SystemEvent(StrEnum):
    STARTED = 'started'
    INTERVIEW_ACCEPTED = 'interview_accepted'
    INTERVIEW_DECLINED = 'interview_declined'
    INTERVIEW_RESCHEDULE_REQUESTED = 'interview_reschedule_requested'
    INTERVIEW_CANCELLED = 'interview_cancelled'


def message_preview(body):
    """Một dòng ngắn cho danh sách hội thoại; tin không phải chữ để giao diện tự ghi."""
    text = ' '.join((body or '').split())
    return text if len(text) <= PREVIEW_CHARS else f'{text[: PREVIEW_CHARS - 1]}…'


MAX_INTERVIEWERS = 10
# Lịch trang lịch phỏng vấn đọc một lần tối đa chừng này ngày (đủ một quý).
MAX_CALENDAR_RANGE_DAYS = 92


class InterviewDisplay(StrEnum):
    """Một bộ nhãn cho mọi màn: ghép trạng thái lưu với giờ hẹn hiện tại."""

    AWAITING = 'awaiting'
    CONFIRMED = 'confirmed'
    ONGOING = 'ongoing'
    DONE = 'done'
    RESCHEDULE_REQUESTED = 'reschedule_requested'
    DECLINED = 'declined'
    CANCELLED = 'cancelled'
    SUPERSEDED = 'superseded'
    # Lời mời chưa được trả lời mà giờ hẹn đã qua.
    EXPIRED = 'expired'


def interview_ends_at(starts_at, duration_minutes, ended_at=None):
    """Giờ kết thúc thật: lúc bấm "Kết thúc" nếu buổi kết thúc sớm, không thì giờ dự kiến."""
    return ended_at or starts_at + timedelta(minutes=duration_minutes)


def interview_display_status(status, starts_at, duration_minutes, now, ended_at=None):
    end = interview_ends_at(starts_at, duration_minutes, ended_at)
    if status == 'accepted':
        if now >= end:
            return InterviewDisplay.DONE
        return InterviewDisplay.ONGOING if now >= starts_at else InterviewDisplay.CONFIRMED
    if status in ('proposed', 'reschedule_requested') and now >= starts_at:
        return InterviewDisplay.EXPIRED
    if status == 'proposed':
        return InterviewDisplay.AWAITING
    return InterviewDisplay(status)


class InterviewAccess(StrEnum):
    """Quan hệ của một NTD với một buổi hẹn."""

    ORGANIZER = 'organizer'  # người đăng tin: thao tác được mọi thứ
    INTERVIEWER = 'interviewer'  # dự buổi: kết thúc sớm và chấm
    EVALUATOR = 'evaluator'  # chỉ được mời chấm
    COMPANY = 'company'  # owner xem cả công ty: chỉ đọc


# Ai cũng gửi phiếu của mình được, trừ owner chỉ xem.
REVIEWER_ACCESS = (
    InterviewAccess.ORGANIZER,
    InterviewAccess.INTERVIEWER,
    InterviewAccess.EVALUATOR,
)
# Tổng người phỏng vấn và người được mời chấm của một vòng.
MAX_ROUND_MEMBERS = MAX_INTERVIEWERS
# Link chấm còn hiệu lực tối đa trên một vòng.
MAX_ROUND_REVIEW_LINKS = 10


def interview_round_actions(
    access, *, status, starts_at, ends_at, ended_early, now, open_application
):
    """Thao tác kết thúc sớm và chấm theo vòng; ``open_application``: hồ sơ chưa có kết quả.

    - Kết thúc: buổi đã nhận, đang diễn ra; người tổ chức hoặc người phỏng vấn.
    - Chấm: buổi đã nhận và đã kết thúc; mọi thành viên (owner chỉ xem).
    - Mời chấm (đồng nghiệp hoặc link người ngoài): người tổ chức, từ lúc đặt lịch, để
      người phỏng vấn ở ngoài đọc CV trước buổi.
    - Nhập thay: người tổ chức, sau buổi.
    """
    accepted = status == 'accepted'
    ended = now >= ends_at
    # Lời mời chưa được trả lời mà đã qua giờ thì không còn buổi nào để chấm.
    live = accepted or (status in ('proposed', 'reschedule_requested') and now < starts_at)
    organizer = access == InterviewAccess.ORGANIZER
    return {
        'end': open_application
        and accepted
        and not ended_early
        and starts_at <= now < ends_at
        and access in (InterviewAccess.ORGANIZER, InterviewAccess.INTERVIEWER),
        'review': open_application and accepted and ended and access in REVIEWER_ACCESS,
        'invite_reviewers': open_application and organizer and live,
        'proxy_review': open_application and organizer and accepted and ended,
    }
