"""HTTP tới Google: OAuth (đổi code, làm mới, thu hồi) và Meet REST API ``spaces.create``."""

import logging

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
TOKEN_URL = 'https://oauth2.googleapis.com/token'  # noqa: S105 - URL, không phải mật khẩu
USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo'
REVOKE_URL = 'https://oauth2.googleapis.com/revoke'
MEET_SPACES_URL = 'https://meet.googleapis.com/v2/spaces'


class GoogleApiError(Exception):
    """Google trả lỗi; ``code`` là mã lỗi của Google (``invalid_grant``…) hoặc ``http``."""

    def __init__(self, code, status=None):
        self.code = code
        self.status = status
        super().__init__(code)


def _timeout():
    return settings.GOOGLE_INTEGRATION_HTTP_TIMEOUT_SECONDS


def _json(response):
    try:
        body = response.json()
    except ValueError:
        body = {}
    if response.ok:
        return body
    error = body.get('error')
    code = error if isinstance(error, str) else (error or {}).get('status') or 'http'
    raise GoogleApiError(code, response.status_code)


def _call(method, url, **kwargs):
    try:
        response = requests.request(method, url, timeout=_timeout(), **kwargs)
    except requests.RequestException as error:
        raise GoogleApiError('network') from error
    return _json(response)


def _client_credentials():
    return {
        'client_id': settings.OAUTH_GOOGLE_CLIENT_ID,
        'client_secret': settings.OAUTH_GOOGLE_CLIENT_SECRET,
    }


def exchange_code(code):
    return _call(
        'POST',
        TOKEN_URL,
        data={
            **_client_credentials(),
            'code': code,
            'grant_type': 'authorization_code',
            'redirect_uri': settings.GOOGLE_INTEGRATION_REDIRECT_URI,
        },
    )


def refresh_access_token(refresh_token):
    return _call(
        'POST',
        TOKEN_URL,
        data={
            **_client_credentials(),
            'refresh_token': refresh_token,
            'grant_type': 'refresh_token',
        },
    )


def fetch_userinfo(access_token):
    return _call('GET', USERINFO_URL, headers={'Authorization': f'Bearer {access_token}'})


def revoke(token):
    """Thu hồi token ở Google; lỗi chỉ ghi log vì phía ProCV vẫn xóa token."""
    try:
        _call('POST', REVOKE_URL, data={'token': token})
    except GoogleApiError as error:
        logger.info('google_revoke_failed', extra={'code': error.code})


def create_space(access_token, config=None):
    """Tạo phòng Meet; trả resource ``Space`` (``meetingUri``, ``meetingCode``…)."""
    return _call(
        'POST',
        MEET_SPACES_URL,
        headers={'Authorization': f'Bearer {access_token}'},
        json={'config': config} if config else {},
    )
