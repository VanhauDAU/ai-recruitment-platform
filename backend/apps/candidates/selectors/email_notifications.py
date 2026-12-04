"""Read queries for candidate email notification settings."""

from ..models import CandidateEmailNotificationSettings


def candidate_email_notification_settings_for_user(user):
    """Return persisted settings or an unsaved object with model-safe defaults."""
    settings = CandidateEmailNotificationSettings.objects.filter(
        candidate_profile__user=user
    ).first()
    return settings or CandidateEmailNotificationSettings()


def candidate_message_email_enabled(user):
    """Ứng viên nhận email khi có tin nhắn ProCV Connect chưa đọc (mặc định bật)."""
    value = (
        CandidateEmailNotificationSettings.objects.filter(candidate_profile__user=user)
        .values_list('connect_message_email', flat=True)
        .first()
    )
    return True if value is None else value
