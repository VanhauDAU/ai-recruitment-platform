"""Định nghĩa thuần của ProCV Connect, dùng chung cho model, service và consumer."""

from .rules import (
    INTERVIEW_ACTIONS,
    MAX_BODY_CHARS,
    MAX_CALENDAR_RANGE_DAYS,
    MAX_INTERVIEWERS,
    PREVIEW_CHARS,
    REACTION_EMOJIS,
    RECALL_WINDOW_SECONDS,
    TYPING_MIN_INTERVAL_SECONDS,
    InterviewDisplay,
    LockedReason,
    Role,
    SystemEvent,
    interview_display_status,
    message_preview,
)

__all__ = [
    'INTERVIEW_ACTIONS',
    'MAX_BODY_CHARS',
    'MAX_CALENDAR_RANGE_DAYS',
    'MAX_INTERVIEWERS',
    'PREVIEW_CHARS',
    'REACTION_EMOJIS',
    'RECALL_WINDOW_SECONDS',
    'TYPING_MIN_INTERVAL_SECONDS',
    'InterviewDisplay',
    'LockedReason',
    'Role',
    'SystemEvent',
    'interview_display_status',
    'message_preview',
]
