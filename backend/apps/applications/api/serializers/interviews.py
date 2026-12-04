"""Buổi hẹn sắp tới của một hồ sơ, gắn vào danh sách hồ sơ của NTD và của ứng viên."""

from django.utils import timezone


def next_interview_of(application) -> dict | None:
    """Buổi gần nhất chưa kết thúc trong prefetch ``live_interviews`` (None nếu không có)."""
    interviews = getattr(application, 'live_interviews', None) or []
    now = timezone.now()
    for item in interviews:
        if item.ends_at > now:
            return {
                'public_id': item.public_id,
                'starts_at': item.starts_at,
                'status': item.status,
                'display_status': str(item.display_status(now)),
            }
    return None
