"""Buổi hẹn sắp tới của một hồ sơ, gắn vào danh sách hồ sơ của NTD và của ứng viên."""

from datetime import timedelta

from django.utils import timezone

from apps.messaging.domain import interview_display_status


def next_interview_of(application) -> dict | None:
    """Buổi gần nhất chưa kết thúc trong prefetch ``live_interviews`` (None nếu không có)."""
    interviews = getattr(application, 'live_interviews', None) or []
    now = timezone.now()
    for item in interviews:
        if item.starts_at + timedelta(minutes=item.duration_minutes) > now:
            return {
                'public_id': item.public_id,
                'starts_at': item.starts_at,
                'status': item.status,
                'display_status': str(
                    interview_display_status(
                        item.status, item.starts_at, item.duration_minutes, now
                    )
                ),
            }
    return None
