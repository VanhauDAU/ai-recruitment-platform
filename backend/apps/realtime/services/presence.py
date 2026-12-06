"""Online presence & last-active tracking in cache (zero DB writes).

Multi-tab safe: each open websocket registers its ``channel_name`` with a short
rolling lease (``ONLINE_WINDOW_SECONDS``), refreshed on every 25s heartbeat.
Closing one tab removes only that socket; closing the last tab flips the user
offline immediately while preserving ``last_active_at`` for 7 days.
"""

from __future__ import annotations

import time
from datetime import UTC, datetime

from django.core.cache import cache

ONLINE_WINDOW_SECONDS = 65
PRESENCE_TTL_SECONDS = 7 * 24 * 3600
MAX_TRACKED_SOCKETS = 12

_USER_KEY = 'presence:user:'
_COMPANY_KEY = 'presence:company:'
OFFLINE_PRESENCE = {'online': False, 'last_active_at': None}


def _user_key(user_id):
    return f'{_USER_KEY}{int(user_id)}'


def _company_key(company_id):
    return f'{_COMPANY_KEY}{int(company_id)}'


def _prune_conns(conns, now):
    if not isinstance(conns, dict):
        return {}
    live = {cid: exp for cid, exp in conns.items() if isinstance(exp, int | float) and exp > now}
    if len(live) <= MAX_TRACKED_SOCKETS:
        return live
    newest = sorted(live.items(), key=lambda item: item[1], reverse=True)[:MAX_TRACKED_SOCKETS]
    return dict(newest)


def touch_presence(user_id, *, conn_id='', company_id=None):
    """Mark ``user_id`` active now; optionally bind socket ``conn_id`` & ``company_id``."""
    if not user_id:
        return
    now = int(time.time())
    ukey = _user_key(user_id)
    current = cache.get(ukey)
    conns = _prune_conns(current.get('conns') if isinstance(current, dict) else None, now)
    if conn_id:
        conns[str(conn_id)] = now + ONLINE_WINDOW_SECONDS
    else:
        conns['_http'] = now + ONLINE_WINDOW_SECONDS
    updates = {ukey: {'last_seen': now, 'conns': conns}}
    if company_id:
        updates[_company_key(company_id)] = {'last_seen': now}
    cache.set_many(updates, PRESENCE_TTL_SECONDS)


def release_presence(user_id, *, conn_id=''):
    """Remove socket ``conn_id`` on clean disconnect while keeping other open tabs live."""
    if not user_id or not conn_id:
        return
    now = int(time.time())
    ukey = _user_key(user_id)
    current = cache.get(ukey)
    if not isinstance(current, dict):
        return
    conns = _prune_conns(current.get('conns'), now)
    conns.pop(str(conn_id), None)
    cache.set(ukey, {'last_seen': now, 'conns': conns}, PRESENCE_TTL_SECONDS)


def _parse_entry(raw, now):
    if not isinstance(raw, dict):
        return OFFLINE_PRESENCE
    conns = raw.get('conns')
    online = isinstance(conns, dict) and any(
        isinstance(exp, int | float) and exp > now for exp in conns.values()
    )
    last_seen = raw.get('last_seen')
    last_active_at = (
        datetime.fromtimestamp(int(last_seen), tz=UTC)
        if isinstance(last_seen, int | float) and last_seen > 0
        else None
    )
    return {'online': online, 'last_active_at': last_active_at}


def presence_for_users(user_ids):
    """Batch-read presence for ``user_ids`` in a single ``cache.get_many`` call."""
    ids = {int(uid) for uid in user_ids if uid}
    if not ids:
        return {}
    now = int(time.time())
    key_map = {_user_key(uid): uid for uid in ids}
    cached = cache.get_many(list(key_map.keys()))
    return {uid: _parse_entry(cached.get(key), now) for key, uid in key_map.items()}
