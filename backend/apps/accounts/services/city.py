"""One-use, browser-bound login grants for the ProCV City server."""

import re
import secrets
from hashlib import sha256
from urllib.parse import urlsplit

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from rest_framework.exceptions import PermissionDenied

from ..models import CityProfile, User
from .access import is_account_accessible
from .token_cache import atomic_pop

_PREFIX = 'city:grant:'
_FIELDS = frozenset(
    'avatar gender tint detail fishing records name xp skin best wins album day games hits combo paid claimed coins shirt hat owned decor style work guild eventDay tasks stock streakDays lastCatchDay rod lure rodDurability lureCounts chairs shoes hair neck outfits shirtRecall1 gradeRecords autoName lastRenameAt nextRenameAt'.split()
)


def challenge(provider, portal, path):
    if not settings.CITY_GAME_URL or len(settings.CITY_SERVICE_TOKEN) < 32:
        return None
    if provider != 'google' or portal != 'main':
        return None
    match = re.fullmatch(r'/(?:procv-city|kham-pha)/\?city=([a-f0-9]{64})', path)
    return match[1] if match else None


def grant(user, binding):
    code = secrets.token_urlsafe(32)
    cache.set(
        _PREFIX + code,
        {'pk': user.pk, 'revision': user.auth_revision, 'binding': binding},
        90,
    )
    return code


def exchange(code, verifier):
    data = atomic_pop(_PREFIX + code)
    if not data or not secrets.compare_digest(
        data['binding'], sha256(verifier.encode()).hexdigest()
    ):
        raise PermissionDenied()
    user = User.objects.filter(pk=data['pk'], role=User.Role.CANDIDATE).first()
    if not is_account_accessible(user) or user.auth_revision != data['revision']:
        raise PermissionDenied()
    profile, _ = CityProfile.objects.get_or_create(user=user)
    return {
        'player': str(profile.player_id),
        'version': profile.version,
        'progress': profile.progress,
        'revision': user.auth_revision,
    }


def account_identity(player, revision):
    profile = CityProfile.objects.select_related('user').filter(player_id=player).first()
    if (
        not profile
        or not profile.user.email_verified
        or profile.user.auth_revision != revision
        or not is_account_accessible(profile.user)
    ):
        raise PermissionDenied()
    social = profile.user.social_accounts.filter(provider=User.Provider.GOOGLE).first()
    raw = social.raw_profile if social else {}
    url = raw.get('picture') if isinstance(raw, dict) else None
    picture = ''
    if isinstance(url, str) and len(url) <= 2048:
        try:
            parts = urlsplit(url)
            if parts.scheme == 'https' and re.fullmatch(
                r'lh[0-9]+[.]googleusercontent[.]com', parts.netloc
            ):
                picture = re.sub(r'=s[0-9]+(-c)?$', '=s256-c', url)
        except ValueError:
            pass
    return {'email': profile.user.email, 'googlePhoto': picture}


def admin_access(player, revision):
    """Resolve the role from the Google-authenticated City identity, never a browser email."""
    profile = CityProfile.objects.select_related('user').filter(player_id=player).first()
    if not profile:
        return False
    user = profile.user
    expected = settings.CITY_ADMIN_EMAIL.strip().casefold()
    return bool(
        expected
        and user.email_verified
        and user.role == User.Role.CANDIDATE
        and user.auth_revision == revision
        and is_account_accessible(user)
        and user.email.casefold() == expected
    )


@transaction.atomic
def sync(player, revision, version, progress):
    record = (
        CityProfile.objects.select_for_update()
        .select_related('user')
        .filter(player_id=player, user__role=User.Role.CANDIDATE)
        .first()
    )
    if (
        not record
        or not is_account_accessible(record.user)
        or record.user.auth_revision != revision
    ):
        raise PermissionDenied()
    if version > record.version:
        record.progress = {k: v for k, v in progress.items() if k in _FIELDS}
        record.version = version
        record.save(update_fields=['progress', 'version', 'updated_at'])
    return {'version': record.version}
