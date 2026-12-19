"""One-use, browser-bound login grants for the ProCV City server."""

import re
import secrets
from hashlib import sha256

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from rest_framework.exceptions import PermissionDenied

from ..models import CityProfile, User
from .access import is_account_accessible
from .token_cache import atomic_pop

_PREFIX = 'city:grant:'
_FIELDS = frozenset(
    'avatar gender tint detail fishing records name xp skin best wins album day games hits combo paid claimed coins shirt hat owned decor style work guild eventDay tasks'.split()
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
