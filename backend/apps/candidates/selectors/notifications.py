"""Read queries for the candidate notification inbox."""

from ..models import CandidateNotification
from ..models.notifications import CONNECT_EVENT_TYPES, SCOPE_CONNECT

__all__ = [
    'CONNECT_EVENT_TYPES',
    'SCOPE_CONNECT',
    'candidate_inbox_queryset',
    'candidate_notification_queryset',
    'candidate_unread_notification_count',
]


def candidate_inbox_queryset(user, scope=None):
    return CandidateNotification.objects.inbox(user, scope)


def candidate_notification_queryset(user, scope=None):
    return candidate_inbox_queryset(user, scope).order_by('-delivered_at', '-id')


def candidate_unread_notification_count(user, scope=None):
    return candidate_inbox_queryset(user, scope).filter(read_at__isnull=True).count()
