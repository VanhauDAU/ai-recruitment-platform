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


def interview_display_status(status, starts_at, duration_minutes, now):
    end = starts_at + timedelta(minutes=duration_minutes)
    if status == 'accepted':
        if now >= end:
            return InterviewDisplay.DONE
        return InterviewDisplay.ONGOING if now >= starts_at else InterviewDisplay.CONFIRMED
    if status in ('proposed', 'reschedule_requested') and now >= starts_at:
        return InterviewDisplay.EXPIRED
    if status == 'proposed':
        return InterviewDisplay.AWAITING
    return InterviewDisplay(status)
