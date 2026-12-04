"""Giữ lịch phỏng vấn khớp với hồ sơ và thành viên công ty (ADR-0043)."""

from django.dispatch import receiver

from apps.applications.signals import application_closed
from apps.employers.signals import recruiter_left_company

from ..services import enqueue_close_application_rounds, release_departed_member


@receiver(application_closed)
def close_rounds_after_decision(sender, application, delay, **kwargs):
    """Hồ sơ rút hoặc có kết quả: hủy vòng chưa diễn ra khi quyết định đã chốt."""
    enqueue_close_application_rounds(application.pk, delay)


@receiver(recruiter_left_company)
def release_member_from_rounds(sender, user, company_id, cancel_organized_rounds=False, **kwargs):
    """Người rời công ty không còn phỏng vấn hay chấm hồ sơ của công ty."""
    release_departed_member(user, company_id, cancel_organized_rounds=cancel_organized_rounds)
