"""Mã hóa token Google khi lưu; token thô không bao giờ ra log hay response."""

import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

from .errors import GoogleIntegrationError


def _fernet():
    configured = settings.GOOGLE_INTEGRATION_TOKEN_ENCRYPTION_KEY
    if configured:
        try:
            return Fernet(configured.encode())
        except (TypeError, ValueError) as error:
            raise ImproperlyConfigured(
                'GOOGLE_INTEGRATION_TOKEN_ENCRYPTION_KEY must be a valid Fernet key.'
            ) from error
    if settings.IS_PRODUCTION:
        raise ImproperlyConfigured('GOOGLE_INTEGRATION_TOKEN_ENCRYPTION_KEY is required.')
    derived = hashlib.sha256(f'{settings.SECRET_KEY}:google-integration-token'.encode()).digest()
    return Fernet(base64.urlsafe_b64encode(derived))


def encrypt_token(token):
    return _fernet().encrypt(token.encode()).decode()


def decrypt_token(ciphertext):
    try:
        return _fernet().decrypt(ciphertext.encode()).decode()
    except InvalidToken as error:
        raise GoogleIntegrationError('google_reconnect_required') from error
