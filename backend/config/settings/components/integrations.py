"""Email, URL frontend, chính sách NTD, mạng xã hội, SMS, OAuth, reCAPTCHA, VietQR."""

from urllib.parse import urlsplit

from config.env import config

from .core import DEBUG, IS_PRODUCTION

RECAPTCHA_SECRET_KEY = config('RECAPTCHA_SECRET_KEY', default='')
RECAPTCHA_SCORE_THRESHOLD = config('RECAPTCHA_SCORE_THRESHOLD', default=0.5, cast=float)

VIETQR_TAX_LOOKUP_ENABLED = config('VIETQR_TAX_LOOKUP_ENABLED', default=True, cast=bool)
VIETQR_TAX_LOOKUP_BASE_URL = config(
    'VIETQR_TAX_LOOKUP_BASE_URL',
    default='https://api.vietqr.io/v2/business',
)
VIETQR_TAX_LOOKUP_CONNECT_TIMEOUT = config(
    'VIETQR_TAX_LOOKUP_CONNECT_TIMEOUT',
    default=2,
    cast=float,
)
VIETQR_TAX_LOOKUP_READ_TIMEOUT = config(
    'VIETQR_TAX_LOOKUP_READ_TIMEOUT',
    default=3,
    cast=float,
)
VIETQR_TAX_LOOKUP_SUCCESS_TTL = config(
    'VIETQR_TAX_LOOKUP_SUCCESS_TTL',
    default=86400,
    cast=int,
)
VIETQR_TAX_LOOKUP_NEGATIVE_TTL = config(
    'VIETQR_TAX_LOOKUP_NEGATIVE_TTL',
    default=900,
    cast=int,
)

EMAIL_HOST = config('EMAIL_HOST', default='smtp.gmail.com')
EMAIL_PORT = config('EMAIL_PORT', default=587, cast=int)
EMAIL_USE_TLS = config('EMAIL_USE_TLS', default=True, cast=bool)
EMAIL_USE_SSL = config('EMAIL_USE_SSL', default=False, cast=bool)
EMAIL_HOST_USER = config('EMAIL_HOST_USER', default='')
EMAIL_HOST_PASSWORD = config('EMAIL_HOST_PASSWORD', default='')
EMAIL_TIMEOUT = config('EMAIL_TIMEOUT', default=10, cast=int)
EMAIL_BACKEND = config('EMAIL_BACKEND', default='') or (
    'django.core.mail.backends.smtp.EmailBackend'
    if EMAIL_HOST_USER
    else 'django.core.mail.backends.console.EmailBackend'
)
EMAIL_FROM_NAME = config('EMAIL_FROM_NAME', default='') or 'ProCV'
EMAIL_FROM_ADDRESS = (
    config('EMAIL_FROM_ADDRESS', default='') or EMAIL_HOST_USER or 'no-reply@procv.site'
)
DEFAULT_FROM_EMAIL = (
    config('DEFAULT_FROM_EMAIL', default='') or f'{EMAIL_FROM_NAME} <{EMAIL_FROM_ADDRESS}>'
)
SERVER_EMAIL = DEFAULT_FROM_EMAIL
EMAIL_SKIP_RESERVED_DOMAINS = True
# Hộp thư của tài khoản mô phỏng (apps.showcase): không có thật, không bao giờ gửi tới.
SHOWCASE_EMAIL_DOMAIN = 'hopthu.procv.site'
EMAIL_SUPPRESSED_DOMAINS = (SHOWCASE_EMAIL_DOMAIN,)

FRONTEND_URL = config('FRONTEND_URL', default='http://localhost:5173')
EMPLOYER_FRONTEND_URL = config('EMPLOYER_FRONTEND_URL', default=FRONTEND_URL)
ADMIN_FRONTEND_URL = config('ADMIN_FRONTEND_URL', default=FRONTEND_URL)


def _hostname(url):
    return (urlsplit(url).hostname or '').lower()


EMPLOYER_HOST = (
    _hostname(EMPLOYER_FRONTEND_URL)
    if _hostname(EMPLOYER_FRONTEND_URL) != _hostname(FRONTEND_URL)
    else ''
)
ADMIN_HOST = (
    _hostname(ADMIN_FRONTEND_URL)
    if _hostname(ADMIN_FRONTEND_URL) != _hostname(FRONTEND_URL)
    else ''
)
EMPLOYER_MARKETING_BASE = '' if EMPLOYER_HOST else '/tuyendung'
EMPLOYER_APP_BASE = f'{EMPLOYER_MARKETING_BASE}/app'
ADMIN_APP_BASE = '' if ADMIN_HOST else '/quan-tri'
FRONTEND_SHELL_URL = config('FRONTEND_SHELL_URL', default=FRONTEND_URL).rstrip('/') + '/'
CV_PRINT_URL = config('CV_PRINT_URL', default=f'{FRONTEND_SHELL_URL}cv-print.html')
FRONTEND_SHELL_TIMEOUT_SECONDS = config(
    'FRONTEND_SHELL_TIMEOUT_SECONDS',
    default=2,
    cast=float,
)
FRONTEND_SHELL_CACHE_SECONDS = config(
    'FRONTEND_SHELL_CACHE_SECONDS',
    default=30,
    cast=int,
)
KNOWLEDGEBASE_PUBLIC_ENABLED = config(
    'KNOWLEDGEBASE_PUBLIC_ENABLED',
    default=not IS_PRODUCTION,
    cast=bool,
)
KNOWLEDGEBASE_SEARCH_INDEX_ENABLED = config(
    'KNOWLEDGEBASE_SEARCH_INDEX_ENABLED',
    default=False,
    cast=bool,
)
ADMIN_INVITATION_PATH = f'{ADMIN_APP_BASE}/loi-moi'
ADMIN_PASSWORD_RESET_PATH = f'{ADMIN_APP_BASE}/dat-lai-mat-khau'
EMPLOYER_EMAIL_VERIFICATION_PATH = f'{EMPLOYER_APP_BASE}/xac-thuc-email'
EMPLOYER_PASSWORD_RESET_PATH = f'{EMPLOYER_APP_BASE}/dat-lai-mat-khau'
EMPLOYER_TERMS_POLICY_VERSION = config('EMPLOYER_TERMS_POLICY_VERSION', default='2026-07-18')
EMPLOYER_DPA_POLICY_VERSION = config('EMPLOYER_DPA_POLICY_VERSION', default='').strip()
EMPLOYER_DPA_DOCUMENT_SHA256 = config('EMPLOYER_DPA_DOCUMENT_SHA256', default='').strip().lower()
# Không có mặc định: DPA phải là văn bản của chính nền tảng, khớp mã băm SHA-256.
EMPLOYER_DPA_DOCUMENT_URL = config('EMPLOYER_DPA_DOCUMENT_URL', default='').strip()
REQUIRE_APPROVED_EMPLOYER_VERIFICATION = config(
    'REQUIRE_APPROVED_EMPLOYER_VERIFICATION',
    default=False,
    cast=bool,
)

CAMPAIGN_SOCIAL_LIVE_NETWORKS = [
    network.strip()
    for network in config('CAMPAIGN_SOCIAL_LIVE_NETWORKS', default='').split(',')
    if network.strip()
]
FACEBOOK_APP_ID = config('FACEBOOK_APP_ID', default='')
FACEBOOK_APP_SECRET = config('FACEBOOK_APP_SECRET', default='')
FACEBOOK_GRAPH_API_VERSION = config('FACEBOOK_GRAPH_API_VERSION', default='v21.0')
FACEBOOK_OAUTH_REDIRECT_URI = config(
    'FACEBOOK_OAUTH_REDIRECT_URI',
    default=f'{FRONTEND_URL.rstrip("/")}/api/employer/social/facebook/callback/',
)
THREADS_APP_ID = config('THREADS_APP_ID', default='')
THREADS_APP_SECRET = config('THREADS_APP_SECRET', default='')
THREADS_GRAPH_API_VERSION = config('THREADS_GRAPH_API_VERSION', default='v1.0')
THREADS_OAUTH_REDIRECT_URI = config('THREADS_OAUTH_REDIRECT_URI', default='')
LINKEDIN_SOCIAL_CLIENT_ID = config('LINKEDIN_SOCIAL_CLIENT_ID', default='')
LINKEDIN_SOCIAL_CLIENT_SECRET = config('LINKEDIN_SOCIAL_CLIENT_SECRET', default='')
LINKEDIN_API_VERSION = config('LINKEDIN_API_VERSION', default='202611')
LINKEDIN_OAUTH_REDIRECT_URI = config('LINKEDIN_OAUTH_REDIRECT_URI', default='')
CAMPAIGN_SOCIAL_TOKEN_ENCRYPTION_KEY = config('CAMPAIGN_SOCIAL_TOKEN_ENCRYPTION_KEY', default='')
CAMPAIGN_SOCIAL_HTTP_TIMEOUT_SECONDS = config(
    'CAMPAIGN_SOCIAL_HTTP_TIMEOUT_SECONDS', default=10.0, cast=float
)

GEOCODING_PROVIDER = config('GEOCODING_PROVIDER', default='disabled').strip().lower()
GEOCODING_API_KEY = config('GEOCODING_API_KEY', default='').strip()
GEOCODING_TIMEOUT_SECONDS = config('GEOCODING_TIMEOUT_SECONDS', default=5.0, cast=float)
GEOCODING_USER_AGENT = config('GEOCODING_USER_AGENT', default='ProCV/1.0 (+https://procv.site)')

EMPLOYER_SMS_OTP_ENABLED = config('EMPLOYER_SMS_OTP_ENABLED', default=False, cast=bool)
EMPLOYER_SMS_PROVIDER = config('EMPLOYER_SMS_PROVIDER', default='disabled').strip().lower()
EMPLOYER_SMS_ENDPOINT_URL = config('EMPLOYER_SMS_ENDPOINT_URL', default='').strip()
EMPLOYER_SMS_API_TOKEN = config('EMPLOYER_SMS_API_TOKEN', default='').strip()
EMPLOYER_SMS_SENDER = config('EMPLOYER_SMS_SENDER', default='').strip()
EMPLOYER_SMS_TEMPLATE_ID = config('EMPLOYER_SMS_TEMPLATE_ID', default='').strip()
EMPLOYER_SMS_PAYLOAD_ENCRYPTION_KEY = config(
    'EMPLOYER_SMS_PAYLOAD_ENCRYPTION_KEY', default=''
).strip()
EMPLOYER_SMS_CHALLENGE_HMAC_KEY = config('EMPLOYER_SMS_CHALLENGE_HMAC_KEY', default='').strip()
EMPLOYER_SMS_CONNECT_TIMEOUT_SECONDS = config(
    'EMPLOYER_SMS_CONNECT_TIMEOUT_SECONDS', default=2.0, cast=float
)
EMPLOYER_SMS_READ_TIMEOUT_SECONDS = config(
    'EMPLOYER_SMS_READ_TIMEOUT_SECONDS', default=5.0, cast=float
)
EMPLOYER_SMS_DISPATCH_STALE_SECONDS = config(
    'EMPLOYER_SMS_DISPATCH_STALE_SECONDS', default=300, cast=int
)
EMPLOYER_SMS_CHALLENGE_RETENTION_DAYS = 30
EMPLOYER_SMS_EVENT_RETENTION_DAYS = 730

EMAIL_VERIFICATION_TTL = config('EMAIL_VERIFICATION_TTL', default=60 * 60 * 24, cast=int)
EMAIL_VERIFICATION_RESEND_COOLDOWN = config(
    'EMAIL_VERIFICATION_RESEND_COOLDOWN', default=60, cast=int
)

PASSWORD_RESET_TTL = config('PASSWORD_RESET_TTL', default=60 * 30, cast=int)
PASSWORD_RESET_RESEND_COOLDOWN = config('PASSWORD_RESET_RESEND_COOLDOWN', default=60, cast=int)
PASSWORD_SETUP_CODE_TTL = config('PASSWORD_SETUP_CODE_TTL', default=60 * 10, cast=int)
PASSWORD_SETUP_GOOGLE_MAX_AGE_SECONDS = config(
    'PASSWORD_SETUP_GOOGLE_MAX_AGE_SECONDS', default=60 * 10, cast=int
)
PASSWORD_SETUP_CODE_RESEND_COOLDOWN = config(
    'PASSWORD_SETUP_CODE_RESEND_COOLDOWN', default=60, cast=int
)

OAUTH_GOOGLE_CLIENT_ID = config('OAUTH_GOOGLE_CLIENT_ID', default='')
OAUTH_GOOGLE_CLIENT_SECRET = config('OAUTH_GOOGLE_CLIENT_SECRET', default='')
OAUTH_FACEBOOK_CLIENT_ID = config('OAUTH_FACEBOOK_CLIENT_ID', default='')
OAUTH_FACEBOOK_CLIENT_SECRET = config('OAUTH_FACEBOOK_CLIENT_SECRET', default='')
OAUTH_FACEBOOK_GRAPH_VERSION = config('OAUTH_FACEBOOK_GRAPH_VERSION', default='v21.0')
OAUTH_LINKEDIN_CLIENT_ID = config('OAUTH_LINKEDIN_CLIENT_ID', default='')
OAUTH_LINKEDIN_CLIENT_SECRET = config('OAUTH_LINKEDIN_CLIENT_SECRET', default='')
OAUTH_MAIN_CALLBACK_URL = config(
    'OAUTH_MAIN_CALLBACK_URL', default=f'{FRONTEND_URL}/oauth/callback'
)
OAUTH_EMPLOYER_CALLBACK_URL = config(
    'OAUTH_EMPLOYER_CALLBACK_URL',
    default=f'{EMPLOYER_FRONTEND_URL.rstrip("/")}{EMPLOYER_APP_BASE}/oauth/callback',
)
# Kết nối Google của NTD để tạo link Meet (ADR-0047): dùng chung OAuth client đăng nhập Google.
GOOGLE_INTEGRATION_REDIRECT_URI = config(
    'GOOGLE_INTEGRATION_REDIRECT_URI',
    default=f'{FRONTEND_URL.rstrip("/")}/api/employer/integrations/google/callback/',
)
GOOGLE_INTEGRATION_TOKEN_ENCRYPTION_KEY = config(
    'GOOGLE_INTEGRATION_TOKEN_ENCRYPTION_KEY', default=''
).strip()
GOOGLE_INTEGRATION_HTTP_TIMEOUT_SECONDS = config(
    'GOOGLE_INTEGRATION_HTTP_TIMEOUT_SECONDS', default=10.0, cast=float
)
OAUTH_STATE_TTL = config('OAUTH_STATE_TTL', default=600, cast=int)  # state chống CSRF: 10 phút
OAUTH_CODE_TTL = config('OAUTH_CODE_TTL', default=60, cast=int)

CLOUDFLARE_ACCESS_TEAM_DOMAIN = config('CLOUDFLARE_ACCESS_TEAM_DOMAIN', default='').strip()
CLOUDFLARE_ACCESS_AUD = config('CLOUDFLARE_ACCESS_AUD', default='').strip()
CLOUDFLARE_ACCESS_OPTIONAL = config('CLOUDFLARE_ACCESS_OPTIONAL', default=False, cast=bool)

ADMIN_MFA_REQUIRED = config('ADMIN_MFA_REQUIRED', default=True, cast=bool)
ADMIN_MFA_ENCRYPTION_KEY = config('ADMIN_MFA_ENCRYPTION_KEY', default='').strip()
ADMIN_MFA_ISSUER = config('ADMIN_MFA_ISSUER', default='ProCV Admin')
ADMIN_REAUTH_MAX_AGE_MINUTES = config('ADMIN_REAUTH_MAX_AGE_MINUTES', default=10, cast=int)

API_DOCS_ENABLED = config('API_DOCS_ENABLED', default=DEBUG, cast=bool)

CV_IMPORT_SOURCE_RETENTION_DAYS = config('CV_IMPORT_SOURCE_RETENTION_DAYS', default=30, cast=int)

TELEGRAM_BOT_TOKEN = config('TELEGRAM_BOT_TOKEN', default='').strip()
TELEGRAM_FEEDBACK_CHAT_ID = config('TELEGRAM_FEEDBACK_CHAT_ID', default='').strip()
TELEGRAM_TIMEOUT_SECONDS = config('TELEGRAM_TIMEOUT_SECONDS', default=5.0, cast=float)
SECURITY_TELEGRAM_CHAT_ID = config('SECURITY_TELEGRAM_CHAT_ID', default='').strip()
EMPLOYER_PHONE_REVIEW_TELEGRAM_CHAT_ID = (
    config('EMPLOYER_PHONE_REVIEW_TELEGRAM_CHAT_ID', default='').strip()
    or TELEGRAM_FEEDBACK_CHAT_ID
)
TELEGRAM_WEBHOOK_SECRET = config('TELEGRAM_WEBHOOK_SECRET', default='').strip()
SECURITY_ADMIN_HOME_COUNTRIES = [
    code.strip().upper()
    for code in config('SECURITY_ADMIN_HOME_COUNTRIES', default='VN').split(',')
    if code.strip()
]
SECURITY_IP_RULES_ENABLED = config('SECURITY_IP_RULES_ENABLED', default=True, cast=bool)
SECURITY_NEW_DEVICE_EMAIL_ENABLED = config(
    'SECURITY_NEW_DEVICE_EMAIL_ENABLED', default=True, cast=bool
)
SECURITY_AUTO_BLOCK_MINUTES = config('SECURITY_AUTO_BLOCK_MINUTES', default=60, cast=int)

# Set both values to enable the ProCV City Google handoff. Never sent to web clients.
CITY_SERVICE_TOKEN = config('CITY_SERVICE_TOKEN', default='')
CITY_GAME_URL = config('CITY_GAME_URL', default='')
CITY_ADMIN_EMAIL = config('CITY_ADMIN_EMAIL', default='levanhaum@gmail.com')
