"""Hằng số và hàm thuần của ProCV Connect."""

import re
from datetime import timedelta
from enum import StrEnum

MAX_BODY_CHARS = 2000
PREVIEW_CHARS = 140
TYPING_MIN_INTERVAL_SECONDS = 3
INTERVIEW_ACTIONS = ('accept', 'decline', 'reschedule')
REACTION_EMOJIS = ('👍', '❤️', '😆', '😮', '😢', '🙏')
RECALL_WINDOW_SECONDS = 60
MAX_PINNED_MESSAGES = 5
MEDIA_TABS = ('images', 'files', 'links')

_URL_PATTERN = re.compile(r'\b((?:https?://|www\.)[^\s<>"\']+)', re.IGNORECASE)
_TRAILING_PUNCTUATION = re.compile(r'[.,!?;:)\]}\'"…]+$')


def extract_urls(text):
    """Tách danh sách ``(url, href)`` từ nội dung tin nhắn, khớp với ``linkifyParts`` ở frontend."""
    urls = []
    for match in _URL_PATTERN.finditer(text or ''):
        url = _TRAILING_PUNCTUATION.sub('', match.group(0))
        if not url:
            continue
        href = f'https://{url}' if url.lower().startswith('www.') else url
        urls.append((url, href))
    return urls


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
    CLOSED = 'closed'
    BLOCKED_BY_ME = 'blocked_by_me'
    ACCOUNT = 'account'
    HANDOVER = 'handover'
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


MAX_BATCH_INTERVIEWS = 20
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

    ORGANIZER = 'organizer'
    COMPANY = 'company'


def interview_round_actions(
    access, *, status, starts_at, ends_at, ended_early, now, open_application
):
    """Thao tác kết thúc sớm và chấm theo vòng; ``open_application``: hồ sơ chưa có kết quả.

    - Kết thúc: buổi đã nhận, đang diễn ra; người tổ chức.
    - Chấm trong ProCV: buổi đã nhận và đã tới giờ bắt đầu, để người tổ chức ghi nhận xét
      ngay trong buổi (owner chỉ xem).
    - Mời chấm (link cá nhân cho đồng nghiệp hoặc người ngoài): người tổ chức, từ lúc đặt
      lịch, để người chấm đọc CV trước buổi.
    - Nhập thay: người tổ chức, sau buổi.
    """
    accepted = status == 'accepted'
    started = now >= starts_at
    ended = now >= ends_at
    live = accepted or (status in ('proposed', 'reschedule_requested') and now < starts_at)
    organizer = access == InterviewAccess.ORGANIZER
    return {
        'end': open_application
        and accepted
        and not ended_early
        and starts_at <= now < ends_at
        and organizer,
        'review': open_application and accepted and started and organizer,
        'invite_reviewers': open_application and organizer and live,
        'proxy_review': open_application and organizer and accepted and ended,
    }


# Nhãn hội thoại: riêng từng tài khoản, bảng màu cố định để giao diện tự dựng màu.
LABEL_COLORS = ('gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink')
MAX_LABELS_PER_USER = 20
MAX_LABEL_NAME_CHARS = 30
