"""Lõi Django: đường dẫn, bí mật, app, middleware, DB, mật khẩu, i18n."""

from pathlib import Path

from decouple import Csv

from config.env import config

BASE_DIR = Path(__file__).resolve().parents[3]


ENVIRONMENT = config('ENVIRONMENT', default='development').strip().lower()
IS_PRODUCTION = ENVIRONMENT == 'production'
_DEFAULT_SECRET_KEY = 'django-insecure-dev-key-change-me-at-least-32-characters'

# SECURITY WARNING: keep the secret key used in production secret!
SECRET_KEY = config('SECRET_KEY', default=_DEFAULT_SECRET_KEY)

# SECURITY WARNING: don't run with debug turned on in production!
DEBUG = config('DEBUG', default=True, cast=bool)
DJANGO_ADMIN_ENABLED = config('DJANGO_ADMIN_ENABLED', default=DEBUG, cast=bool)

ALLOWED_HOSTS = config('ALLOWED_HOSTS', default='localhost,127.0.0.1', cast=Csv())


INSTALLED_APPS = [
    'daphne',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'django.contrib.postgres',
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'drf_spectacular',
    'corsheaders',
    'channels',
    'apps.accounts',
    'apps.skills',
    'apps.candidates',
    'apps.employers',
    'apps.locations',
    'apps.cv_templates',
    'apps.cvs',
    'apps.jobs',
    'apps.applications',
    'apps.ai_core',
    'apps.matching',
    'apps.campaigns',
    'apps.integrations',
    'apps.dashboard',
    'apps.sitecontent',
    'apps.blog',
    'apps.privacy',
    'apps.knowledgebase',
    'apps.uploads',
    'apps.realtime',
    'apps.messaging',
    'apps.security',
    'apps.showcase',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'common.http.request_context.RequestContextMiddleware',
    'common.http.security.ApiSecurityHeadersMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'apps.security.api.middleware.IPRuleMiddleware',
    'common.http.security.AuthCookieOriginMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.locale.LocaleMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'apps.sitecontent.api.middleware.MaintenanceModeMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'
ASGI_APPLICATION = 'config.asgi.application'


DB_STATEMENT_TIMEOUT_MS = config('DB_STATEMENT_TIMEOUT_MS', default=0, cast=int)
DB_IDLE_IN_TRANSACTION_TIMEOUT_MS = config('DB_IDLE_IN_TRANSACTION_TIMEOUT_MS', default=0, cast=int)
_DB_SESSION_OPTIONS = ['-c jit=off']
if DB_STATEMENT_TIMEOUT_MS > 0:
    _DB_SESSION_OPTIONS.append(f'-c statement_timeout={DB_STATEMENT_TIMEOUT_MS}')
if DB_IDLE_IN_TRANSACTION_TIMEOUT_MS > 0:
    _DB_SESSION_OPTIONS.append(
        f'-c idle_in_transaction_session_timeout={DB_IDLE_IN_TRANSACTION_TIMEOUT_MS}'
    )

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': config('DB_NAME', default='ai_career_coach'),
        'USER': config('DB_USER', default='postgres'),
        'PASSWORD': config('DB_PASSWORD', default='postgres'),
        'HOST': config('DB_HOST', default='localhost'),
        'PORT': config('DB_PORT', default='5432'),
        'CONN_MAX_AGE': config('DB_CONN_MAX_AGE', default=60, cast=int),
        'CONN_HEALTH_CHECKS': True,
        'OPTIONS': {'options': ' '.join(_DB_SESSION_OPTIONS)},
    }
}

AUTH_USER_MODEL = 'accounts.User'

SILENCED_SYSTEM_CHECKS = ['auth.E003', 'auth.W004']


AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
        'OPTIONS': {'min_length': 8},
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
    {
        'NAME': 'common.auth.pwned_password.PwnedPasswordValidator',
    },
]
PASSWORD_BREACH_CHECK_ENABLED = config('PASSWORD_BREACH_CHECK_ENABLED', default=True, cast=bool)


LANGUAGE_CODE = 'vi'

LANGUAGES = [
    ('vi', 'Tiếng Việt'),
    ('en', 'English'),
]

LOCALE_PATHS = [BASE_DIR / 'locale', BASE_DIR / 'common' / 'locale']

TIME_ZONE = 'UTC'

USE_I18N = True

USE_TZ = True
