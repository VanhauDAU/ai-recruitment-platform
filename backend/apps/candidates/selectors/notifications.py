"""Read queries for the candidate notification inbox."""

from ..models import CandidateNotification

Event = CandidateNotification.EventType

# Thông báo sinh ra từ ProCV Connect: buổi hẹn phỏng vấn được tạo và đổi trong cuộc trò chuyện.
CONNECT_EVENT_TYPES = (Event.INTERVIEW_SCHEDULED, Event.INTERVIEW_UPDATED, Event.INTERVIEW_REMINDER)
SCOPE_CONNECT = 'connect'


def candidate_inbox_queryset(user, scope=None):
    """Only released notices on the website channel; scheduled, withdrawn or
    web-disabled ones stay invisible. `scope='connect'` keeps the chat ones."""
    queryset = CandidateNotification.objects.filter(
        recipient=user, delivered_at__isnull=False, show_in_inbox=True
    )
    if scope == SCOPE_CONNECT:
        queryset = queryset.filter(event_type__in=CONNECT_EVENT_TYPES)
    return queryset


def candidate_notification_queryset(user, scope=None):
    return candidate_inbox_queryset(user, scope).order_by('-delivered_at', '-id')


def candidate_unread_notification_count(user, scope=None):
    return candidate_inbox_queryset(user, scope).filter(read_at__isnull=True).count()
