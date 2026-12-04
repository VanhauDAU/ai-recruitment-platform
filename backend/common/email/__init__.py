"""Infrastructure-only email transport."""

from .backend import is_undeliverable_address, recipient_domain, send_html_email
from .delivery import (
    PROVIDER_QUOTA,
    RESERVED_DOMAIN,
    DeliveryHooks,
    EmailPriority,
    EmailStatus,
    is_quota_error,
    register_delivery_hooks,
    use_delivery_hooks,
)

__all__ = [
    'PROVIDER_QUOTA',
    'RESERVED_DOMAIN',
    'DeliveryHooks',
    'EmailPriority',
    'EmailStatus',
    'is_quota_error',
    'is_undeliverable_address',
    'recipient_domain',
    'register_delivery_hooks',
    'send_html_email',
    'use_delivery_hooks',
]
