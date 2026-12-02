"""Celery task entry points for the security domain."""

from .maintenance import purge_expired_security_events

__all__ = ['purge_expired_security_events']
