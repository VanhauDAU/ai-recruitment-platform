"""Tạo phòng Google Meet bằng tài khoản Google nhà tuyển dụng đã kết nối (ADR-0047)."""

import logging

from django.core.cache import cache

from ..models import GoogleConnection
from . import google_client
from .crypto import decrypt_token, encrypt_token
from .errors import GoogleIntegrationError
from .google_connections import access_token_key, google_integration_available, mark_expired

logger = logging.getLogger(__name__)

# Ai có link đều vào thẳng, không phải "xin vào": ứng viên thường không cùng tổ chức.
OPEN_SPACE_CONFIG = {'accessType': 'OPEN'}
REFRESH_MARGIN_SECONDS = 60


def _access_token(connection, *, force_refresh=False):
    key = access_token_key(connection)
    cached = None if force_refresh else cache.get(key)
    if cached:
        return decrypt_token(cached)
    try:
        token = google_client.refresh_access_token(
            decrypt_token(connection.refresh_token_ciphertext)
        )
    except google_client.GoogleApiError as error:
        if error.code in {'invalid_grant', 'unauthorized_client'}:
            mark_expired(connection, error.code)
            raise GoogleIntegrationError('google_reconnect_required') from error
        raise GoogleIntegrationError('google_provider_error') from error
    access_token = token['access_token']
    ttl = int(token.get('expires_in', 3600)) - REFRESH_MARGIN_SECONDS
    if ttl > 0:
        cache.set(key, encrypt_token(access_token), ttl)
    return access_token


def _create_space(access_token):
    try:
        return google_client.create_space(access_token, OPEN_SPACE_CONFIG)
    except google_client.GoogleApiError as error:
        if error.status != 400:
            raise
        # Một số loại tài khoản không cho đặt accessType: tạo phòng với cấu hình mặc định.
        logger.info('google_meet_open_access_rejected')
        return google_client.create_space(access_token)


def create_meet_link(user):
    """Trả ``meetingUri`` của một phòng Meet mới do tài khoản Google của ``user`` sở hữu."""
    if not google_integration_available():
        raise GoogleIntegrationError('google_not_configured')
    connection = GoogleConnection.objects.filter(user=user).first()
    if connection is None:
        raise GoogleIntegrationError('google_not_connected')
    if connection.status != GoogleConnection.Status.CONNECTED:
        raise GoogleIntegrationError('google_reconnect_required')
    try:
        try:
            space = _create_space(_access_token(connection))
        except google_client.GoogleApiError as error:
            if error.status != 401:
                raise
            space = _create_space(_access_token(connection, force_refresh=True))
    except google_client.GoogleApiError as error:
        logger.warning(
            'google_meet_create_failed', extra={'code': error.code, 'status': error.status}
        )
        if error.status in {401, 403, 404}:
            raise GoogleIntegrationError('google_meet_unavailable') from error
        raise GoogleIntegrationError('google_provider_error') from error
    meeting_uri = space.get('meetingUri', '')
    if not meeting_uri.startswith('https://'):
        raise GoogleIntegrationError('google_provider_error')
    return meeting_uri
