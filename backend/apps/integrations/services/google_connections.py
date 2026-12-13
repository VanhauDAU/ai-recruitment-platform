"""Kết nối tài khoản Google của nhà tuyển dụng qua OAuth (ADR-0047).

Trình duyệt quay về callback không mang JWT nên người dùng được nhận ra bằng
``state`` đã ký, chứa nonce dùng một lần giữ 10 phút trong cache (cùng cách với
kết nối mạng xã hội của chiến dịch). Chỉ refresh token được lưu, đã mã hóa.
"""

import secrets
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import signing
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone

from ..domain import GOOGLE_CONNECT_SCOPES, GOOGLE_MEET_SCOPE
from ..models import GoogleConnection
from . import google_client
from .crypto import decrypt_token, encrypt_token
from .errors import GoogleIntegrationError

STATE_SALT = 'google-integration-oauth'
OAUTH_TTL = 600


class GoogleConnectError(Exception):
    """Kết nối thất bại trong callback; ``code`` thành tham số trên URL trang Tích hợp."""

    def __init__(self, code):
        self.code = code
        super().__init__(code)


def google_integration_available():
    """Bật khi có OAuth client Google; production còn cần key mã hóa token riêng."""
    has_client = bool(settings.OAUTH_GOOGLE_CLIENT_ID and settings.OAUTH_GOOGLE_CLIENT_SECRET)
    has_key = bool(settings.GOOGLE_INTEGRATION_TOKEN_ENCRYPTION_KEY) or not settings.IS_PRODUCTION
    return has_client and has_key


def _nonce_key(nonce):
    return f'google-oauth-nonce:{nonce}'


def access_token_key(connection):
    return f'google-access-token:{connection.public_id}'


def start_connection(user):
    if not google_integration_available():
        raise GoogleIntegrationError('google_not_configured')
    nonce = secrets.token_urlsafe(16)
    cache.set(_nonce_key(nonce), user.pk, OAUTH_TTL)
    state = signing.dumps({'u': user.pk, 'n': nonce}, salt=STATE_SALT)
    query = {
        'client_id': settings.OAUTH_GOOGLE_CLIENT_ID,
        'redirect_uri': settings.GOOGLE_INTEGRATION_REDIRECT_URI,
        'response_type': 'code',
        'scope': ' '.join(GOOGLE_CONNECT_SCOPES),
        'access_type': 'offline',
        'prompt': 'consent',
        'include_granted_scopes': 'true',
        'state': state,
    }
    if user.email:
        query['login_hint'] = user.email
    return f'{google_client.AUTHORIZE_URL}?{urlencode(query)}'


def _state_user(state):
    try:
        payload = signing.loads(state, salt=STATE_SALT, max_age=OAUTH_TTL)
    except signing.BadSignature as error:
        raise GoogleConnectError('expired') from error
    nonce = payload.get('n', '')
    if not nonce or cache.get(_nonce_key(nonce)) != payload.get('u'):
        raise GoogleConnectError('expired')
    cache.delete(_nonce_key(nonce))
    user = get_user_model().objects.filter(pk=payload['u'], is_active=True).first()
    if user is None or not user.is_employer:
        raise GoogleConnectError('expired')
    return user


def complete_connection(*, code, state):
    """Đổi ``code`` lấy token và lưu kết nối của người dùng trong ``state``."""
    user = _state_user(state)
    try:
        token = google_client.exchange_code(code)
    except google_client.GoogleApiError as error:
        raise GoogleConnectError('provider') from error
    refresh_token = token.get('refresh_token', '')
    scopes = token.get('scope', '')
    if GOOGLE_MEET_SCOPE not in scopes.split():
        # Người dùng bỏ tick quyền Meet ở màn hình đồng ý: token vô dụng, trả lại luôn.
        google_client.revoke(refresh_token or token.get('access_token', ''))
        raise GoogleConnectError('scope_missing')
    if not refresh_token:
        raise GoogleConnectError('provider')
    try:
        profile = google_client.fetch_userinfo(token['access_token'])
    except google_client.GoogleApiError as error:
        raise GoogleConnectError('provider') from error
    return _save(user, profile=profile, scopes=scopes, refresh_token=refresh_token)


@transaction.atomic
def _save(user, *, profile, scopes, refresh_token):
    previous = GoogleConnection.objects.select_for_update().filter(user=user).first()
    if previous is not None:
        cache.delete(access_token_key(previous))
    connection, _created = GoogleConnection.objects.update_or_create(
        user=user,
        defaults={
            'google_sub': profile.get('sub', ''),
            'google_email': profile.get('email', ''),
            'scopes': scopes,
            'refresh_token_ciphertext': encrypt_token(refresh_token),
            'status': GoogleConnection.Status.CONNECTED,
            'last_error_code': '',
            'connected_at': timezone.now(),
        },
    )
    return connection


def disconnect(user):
    """Thu hồi token ở Google (sau commit) và xóa kết nối; không có kết nối thì bỏ qua."""
    connection = GoogleConnection.objects.filter(user=user).first()
    if connection is None:
        return
    cache.delete(access_token_key(connection))
    ciphertext = connection.refresh_token_ciphertext
    connection.delete()

    def _revoke():
        try:
            google_client.revoke(decrypt_token(ciphertext))
        except GoogleIntegrationError:
            pass

    transaction.on_commit(_revoke)


def mark_expired(connection, code):
    cache.delete(access_token_key(connection))
    GoogleConnection.objects.filter(pk=connection.pk).update(
        status=GoogleConnection.Status.EXPIRED, last_error_code=code[:64]
    )
