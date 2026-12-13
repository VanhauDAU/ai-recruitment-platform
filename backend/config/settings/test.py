"""Fast, isolated settings for Django's test runner and CI."""

import atexit
import shutil
import tempfile
from pathlib import Path

from .base import *

ENVIRONMENT = 'test'
IS_PRODUCTION = False
DEBUG = False
DJANGO_ADMIN_ENABLED = False
R2_ENABLED = False
KNOWLEDGEBASE_PUBLIC_ENABLED = True
KNOWLEDGEBASE_SEARCH_INDEX_ENABLED = False
R2_PUBLIC_BASE_URL = ''
MEDIA_PUBLIC_BASE_URL = ''

SECRET_KEY = 'test-only-secret-key-at-least-32-characters-long'
SIMPLE_JWT = {**SIMPLE_JWT, 'SIGNING_KEY': SECRET_KEY}

PASSWORD_HASHERS = ['django.contrib.auth.hashers.MD5PasswordHasher']
PASSWORD_BREACH_CHECK_ENABLED = False

_TEST_MEDIA_BASE = Path(tempfile.mkdtemp(prefix='procv-test-media-'))
atexit.register(shutil.rmtree, _TEST_MEDIA_BASE, ignore_errors=True)
PUBLIC_MEDIA_ROOT = _TEST_MEDIA_BASE / 'public-media'
MEDIA_ROOT = PUBLIC_MEDIA_ROOT
PRIVATE_MEDIA_ROOT = _TEST_MEDIA_BASE / 'private-media'
UPLOAD_QUARANTINE_ROOT = _TEST_MEDIA_BASE / 'quarantine'

STORAGES = {
    'default': {
        'BACKEND': 'common.storage.private.PrivateFileSystemStorage',
        'OPTIONS': {'location': PRIVATE_MEDIA_ROOT, 'base_url': None},
    },
    'private_media': {
        'BACKEND': 'common.storage.private.PrivateFileSystemStorage',
        'OPTIONS': {'location': PRIVATE_MEDIA_ROOT, 'base_url': None},
    },
    'quarantine': {
        'BACKEND': 'common.storage.private.QuarantineFileSystemStorage',
        'OPTIONS': {'location': UPLOAD_QUARANTINE_ROOT, 'base_url': None},
    },
    'public_media': {
        'BACKEND': 'django.core.files.storage.FileSystemStorage',
        'OPTIONS': {'location': PUBLIC_MEDIA_ROOT, 'base_url': MEDIA_URL},
    },
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
}

CHANNEL_LAYERS = {'default': {'BACKEND': 'channels.layers.InMemoryChannelLayer'}}
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
        'LOCATION': 'procv-tests',
    },
}
EMAIL_BACKEND = 'django.core.mail.backends.locmem.EmailBackend'
EMAIL_SKIP_RESERVED_DOMAINS = False
CAMPAIGN_SOCIAL_LIVE_NETWORKS = []
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
TELEGRAM_BOT_TOKEN = ''
UPLOAD_QUARANTINE_ENABLED = True
UPLOAD_SCANNER_BACKEND = 'apps.uploads.tests.fakes.FakeUploadScanner'
UPLOAD_SESSION_ALLOWED_PURPOSES = (
    'employer_verification',
    'employer_company_update',
    'candidate_cv',
)
UPLOAD_SCAN_RETRY_BASE_SECONDS = 1
EMPLOYER_DPA_POLICY_VERSION = 'test-dpa-v1'
EMPLOYER_DPA_DOCUMENT_SHA256 = 'a' * 64
EMPLOYER_DPA_DOCUMENT_URL = 'https://example.test/employer-dpa/test-dpa-v1'

EMPLOYER_UPLOAD_SESSION_REQUIRED = False
CANDIDATE_UPLOAD_SESSION_REQUIRED = False
EMPLOYER_BADGE_POLICY_MODE = 'enforce'

ANNOUNCEMENT_REMOTE_ENABLED_SURFACES = (
    'candidate',
    'employer_marketing',
    'employer_workspace',
    'admin_workspace',
)

SECURE_SSL_REDIRECT = False
SECURE_PROXY_SSL_HEADER = None
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
SECURE_HSTS_SECONDS = 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = False
SECURE_HSTS_PRELOAD = False

MATCHING_ENCODER_BACKEND = 'hashing'
MATCHING_RERANKER_BACKEND = 'none'
MATCHING_PRECOMPUTE_ENABLED = False

# Middleware quy tắc IP đọc DB ở request đầu tiên; test của apps.security tự bật lại.
SECURITY_IP_RULES_ENABLED = False
ADMIN_MFA_REQUIRED = False
SECURITY_NEW_DEVICE_EMAIL_ENABLED = False
