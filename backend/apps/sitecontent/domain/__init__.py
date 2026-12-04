"""Định nghĩa thuần (không ORM) của app sitecontent."""

from .email_delivery import (
    DAILY_BUDGET,
    DEFAULT_EMAIL_DAILY_BUDGET,
    EMAIL_KIND_LABELS,
    PRIORITY_CEILINGS,
    PROVIDER_PAUSE_KEY,
    PROVIDER_PAUSE_SECONDS,
    PROVIDER_PAUSED,
    EmailDeliveryPriority,
    EmailDeliveryStatus,
    email_kind_label,
)

__all__ = [
    'DAILY_BUDGET',
    'DEFAULT_EMAIL_DAILY_BUDGET',
    'PRIORITY_CEILINGS',
    'PROVIDER_PAUSE_KEY',
    'PROVIDER_PAUSE_SECONDS',
    'PROVIDER_PAUSED',
    'EMAIL_KIND_LABELS',
    'EmailDeliveryPriority',
    'EmailDeliveryStatus',
    'email_kind_label',
]
