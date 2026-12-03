"""Firebase Phone Auth: verify the ID token the browser got after confirming the SMS code.

Firebase signs ID tokens with rotating keys published as a JWKS; PyJWKClient caches
them so a verification normally makes no network call (ADR-0039).
"""

from __future__ import annotations

from functools import lru_cache

import jwt
from django.conf import settings

FIREBASE_JWKS_URL = (
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
)
CLOCK_SKEW_SECONDS = 30


class FirebaseTokenError(Exception):
    """Log-safe failure; ``retryable`` means Google's key endpoint was unreachable."""

    def __init__(self, reason_code, *, retryable=False):
        self.reason_code = reason_code
        self.retryable = retryable
        super().__init__(reason_code)


@lru_cache(maxsize=1)
def _jwk_client():
    return jwt.PyJWKClient(
        FIREBASE_JWKS_URL,
        cache_keys=True,
        lifespan=3600,
        timeout=settings.EMPLOYER_SMS_READ_TIMEOUT_SECONDS,
    )


def firebase_web_config():
    return {
        'api_key': settings.FIREBASE_WEB_API_KEY,
        'auth_domain': settings.FIREBASE_AUTH_DOMAIN,
        'project_id': settings.FIREBASE_PROJECT_ID,
    }


def verify_firebase_id_token(id_token):
    """Return the verified claims of a Firebase ID token for this project."""

    project_id = settings.FIREBASE_PROJECT_ID
    if not project_id:
        raise FirebaseTokenError('firebase_not_configured', retryable=True)
    try:
        signing_key = _jwk_client().get_signing_key_from_jwt(id_token)
    except jwt.PyJWKClientConnectionError as error:
        raise FirebaseTokenError('firebase_keys_unavailable', retryable=True) from error
    except jwt.PyJWTError as error:
        raise FirebaseTokenError('firebase_token_invalid') from error
    try:
        claims = jwt.decode(
            id_token,
            signing_key.key,
            algorithms=['RS256'],
            audience=project_id,
            issuer=f'https://securetoken.google.com/{project_id}',
            leeway=CLOCK_SKEW_SECONDS,
            options={'require': ['exp', 'iat', 'aud', 'iss', 'sub', 'auth_time']},
        )
    except jwt.PyJWTError as error:
        raise FirebaseTokenError('firebase_token_invalid') from error
    if not claims.get('sub') or not claims.get('phone_number'):
        raise FirebaseTokenError('firebase_token_invalid')
    return claims
