"""Tham số nghiệp vụ: consent, thông báo đa cổng, lượt xem tin, chính sách tin."""

from decouple import Csv

from config.env import config

from .core import IS_PRODUCTION

CONSENT_POLICY_VERSION = config('CONSENT_POLICY_VERSION', default=2, cast=int)
CONSENT_COOKIE_NAME = config('CONSENT_COOKIE_NAME', default='procv_consent')
CONSENT_COOKIE_MAX_AGE = 180 * 24 * 60 * 60
CONSENT_COOKIE_SECURE = IS_PRODUCTION
CONSENT_COOKIE_SAMESITE = 'Lax'

ANNOUNCEMENT_REMOTE_ENABLED_SURFACES = tuple(
    surface.strip().lower()
    for surface in config(
        'ANNOUNCEMENT_REMOTE_ENABLED_SURFACES',
        default='',
        cast=Csv(),
    )
    if surface.strip()
)

JOB_VIEWER_COOKIE_NAME = config('JOB_VIEWER_COOKIE_NAME', default='procv_viewer_id')
JOB_VIEWER_COOKIE_MAX_AGE = 365 * 24 * 60 * 60
JOB_VIEWER_COOKIE_SECURE = IS_PRODUCTION
JOB_VIEWER_COOKIE_SAMESITE = 'Lax'


EMPLOYER_BADGE_POLICY_MODE = config('EMPLOYER_BADGE_POLICY_MODE', default='shadow').strip().lower()
