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

# Test cryptography must be deterministic and independent from a developer's
# local .env. Keep both Django and SimpleJWT on the same sufficiently long key.
SECRET_KEY = 'test-only-secret-key-at-least-32-characters-long'
SIMPLE_JWT = {**SIMPLE_JWT, 'SIGNING_KEY': SECRET_KEY}

# Production keeps Django's default PBKDF2 hasher (hundreds of thousands of
# iterations, ~0.2s per hash). Fixtures create users in almost every setUp, so
# that cost is paid once per test. Tests only need a hasher that round-trips
# through set_password/check_password; this setting is test-only.
PASSWORD_HASHERS = ['django.contrib.auth.hashers.MD5PasswordHasher']
# Test không gọi mạng: validator Have I Been Pwned tự bỏ qua (test riêng bật lại
# bằng override_settings và giả lập HTTP).
PASSWORD_BREACH_CHECK_ENABLED = False

# Test files must never land in a developer's real media roots. Each run gets
# its own temporary tree; the roots stay distinct and non-nested like production.
_TEST_MEDIA_BASE = Path(tempfile.mkdtemp(prefix='procv-test-media-'))
atexit.register(shutil.rmtree, _TEST_MEDIA_BASE, ignore_errors=True)
PUBLIC_MEDIA_ROOT = _TEST_MEDIA_BASE / 'public-media'
MEDIA_ROOT = PUBLIC_MEDIA_ROOT
PRIVATE_MEDIA_ROOT = _TEST_MEDIA_BASE / 'private-media'
UPLOAD_QUARANTINE_ROOT = _TEST_MEDIA_BASE / 'quarantine'

# Never let a local .env switch test storage to a real R2 bucket. Tests use the
# same local media contract as before and must not require network credentials.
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

# Tests must not depend on a developer's Redis, SMTP server, or Celery worker.
CHANNEL_LAYERS = {'default': {'BACKEND': 'channels.layers.InMemoryChannelLayer'}}
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
        'LOCATION': 'procv-tests',
    },
}
EMAIL_BACKEND = 'django.core.mail.backends.locmem.EmailBackend'
# Fixture dùng @example.com và đọc mail.outbox; test riêng bật lại bằng override_settings.
EMAIL_SKIP_RESERVED_DOMAINS = False
# Tests never call Meta, whatever a developer's local .env selects.
CAMPAIGN_SOCIAL_LIVE_NETWORKS = []
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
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

# Behaviour flags must be deterministic in tests.  The base settings load a
# developer's ``backend/.env`` before this module, so leaving these values
# unpinned makes the same suite pass or fail depending on which pilot features
# happen to be enabled locally.  Tests for an enabled feature opt in explicitly
# with ``override_settings``.
EMPLOYER_UPLOAD_SESSION_REQUIRED = False
CANDIDATE_UPLOAD_SESSION_REQUIRED = False
EMPLOYER_BADGE_POLICY_MODE = 'enforce'

# Announcement tests exercise every surface by default. Individual kill-switch
# tests override this setting explicitly.
ANNOUNCEMENT_REMOTE_ENABLED_SURFACES = (
    'candidate',
    'employer_marketing',
    'employer_workspace',
    'admin_workspace',
)

# These flags must never redirect the Django test client away from HTTP routes.
SECURE_SSL_REDIRECT = False
SECURE_PROXY_SSL_HEADER = None
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
SECURE_HSTS_SECONDS = 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = False
SECURE_HSTS_PRELOAD = False

# Đối sánh CV–JD: mã hóa tất định không cần torch, không cross-encoder (test cần thì tự bật
# `hashing`), không tự tính vector khi lưu CV/tin (test tự gọi khi cần). Ghi đè cả giá trị
# của backend/.env để test không phụ thuộc mô hình đang bật ở máy.
MATCHING_ENCODER_BACKEND = 'hashing'
MATCHING_RERANKER_BACKEND = 'none'
MATCHING_PRECOMPUTE_ENABLED = False

# Middleware quy tắc IP đọc DB ở request đầu tiên; test của apps.security tự bật lại.
SECURITY_IP_RULES_ENABLED = False
# Test đăng nhập admin cũ nhận token ngay; test TOTP tự bật lại.
ADMIN_MFA_REQUIRED = False
# Email thiết bị mới làm lệch đếm mail của test cũ; test riêng tự bật lại.
SECURITY_NEW_DEVICE_EMAIL_ENABLED = False
