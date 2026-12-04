"""Infrastructure-only email transport."""

from .backend import is_undeliverable_address, send_html_email

__all__ = ['is_undeliverable_address', 'send_html_email']
