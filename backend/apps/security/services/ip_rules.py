"""Quy tắc IP: chặn IP/dải IP và (tùy chọn) giới hạn API quản trị vào dải tin cậy.

Danh sách quy tắc còn hiệu lực được cache theo phiên bản: mọi lần ghi tăng phiên
bản nên middleware thấy thay đổi ngay mà không phải đọc DB mỗi request.
"""

from datetime import timedelta
from ipaddress import ip_address, ip_network

from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext as _

from apps.accounts.services import record_admin_action
from common.http.request_context import current_request, request_fingerprint

from ..domain import IPRuleAction, IPRuleSource
from ..models import IPRule

_VERSION_KEY = 'security:ip_rules:version'
_RULES_TTL = 300


def _version():
    return cache.get_or_set(_VERSION_KEY, 1, None)


def _bump_version():
    try:
        cache.incr(_VERSION_KEY)
    except ValueError:
        cache.set(_VERSION_KEY, 2, None)


def _active_queryset(now=None):
    now = now or timezone.now()
    return IPRule.objects.filter(Q(expires_at__isnull=True) | Q(expires_at__gt=now))


def active_networks():
    """``{'block': [(network, id)], 'allow_admin': [...]}`` còn hiệu lực, có cache."""
    key = f'security:ip_rules:{_version()}'
    cached = cache.get(key)
    if cached is None:
        cached = {IPRuleAction.BLOCK: [], IPRuleAction.ALLOW_ADMIN: []}
        for rule_id, cidr, action, expires_at in _active_queryset().values_list(
            'id', 'cidr', 'action', 'expires_at'
        ):
            cached[action].append((cidr, rule_id, expires_at.timestamp() if expires_at else None))
        cache.set(key, cached, _RULES_TTL)
    now = timezone.now().timestamp()
    return {
        action: [
            (ip_network(cidr, strict=False), rule_id)
            for cidr, rule_id, expires in rules
            if expires is None or expires > now
        ]
        for action, rules in cached.items()
    }


def _contains(networks, ip):
    if not ip:
        return None
    try:
        address = ip_address(ip)
    except ValueError:
        return None
    return next((rule_id for network, rule_id in networks if address in network), None)


def blocking_rule_id(ip):
    return _contains(active_networks()[IPRuleAction.BLOCK], ip)


def admin_ip_allowed(ip):
    """Không có quy tắc allow_admin nào nghĩa là không giới hạn."""
    allowed = active_networks()[IPRuleAction.ALLOW_ADMIN]
    return not allowed or _contains(allowed, ip) is not None


def normalize_cidr(value):
    try:
        network = ip_network((value or '').strip(), strict=False)
    except ValueError as error:
        raise ValidationError({'cidr': _('Địa chỉ IP hoặc dải CIDR không hợp lệ.')}) from error
    if network.num_addresses > 2**16 and network.version == 4:
        raise ValidationError({'cidr': _('Dải IP quá rộng (tối đa /16 với IPv4).')})
    return network.with_prefixlen if network.num_addresses > 1 else str(network.network_address)


def _allow_admin_networks(exclude_id=None):
    queryset = _active_queryset().filter(action=IPRuleAction.ALLOW_ADMIN)
    if exclude_id is not None:
        queryset = queryset.exclude(pk=exclude_id)
    return [ip_network(cidr, strict=False) for cidr in queryset.values_list('cidr', flat=True)]


def _ensure_not_self_lockout(actor_ip, *, block=None, allow=None, removing_allow_id=None):
    """Không cho người thao tác tự khóa mình khỏi cổng quản trị."""
    if not actor_ip:
        return
    address = ip_address(actor_ip)
    if block is not None and address in block:
        raise ValidationError({'cidr': _('Dải này chứa IP bạn đang dùng; bạn sẽ tự khóa mình.')})
    if allow is not None and not any(address in net for net in [*_allow_admin_networks(), allow]):
        raise ValidationError(
            {'cidr': _('Thêm dải chứa IP bạn đang dùng trước, nếu không bạn sẽ tự khóa mình.')}
        )
    if removing_allow_id is not None:
        remaining = _allow_admin_networks(exclude_id=removing_allow_id)
        if remaining and not any(address in net for net in remaining):
            raise ValidationError(
                {'detail': _('Xóa quy tắc này sẽ chặn IP bạn đang dùng khỏi cổng quản trị.')}
            )


def create_ip_rule(*, actor, cidr, action, reason, expires_at=None, alert=None, source=None):
    cidr = normalize_cidr(cidr)
    network = ip_network(cidr, strict=False)
    if actor:
        actor_ip = request_fingerprint(current_request())['ip']
        is_block = action == IPRuleAction.BLOCK
        _ensure_not_self_lockout(
            actor_ip, block=network if is_block else None, allow=None if is_block else network
        )
    rule = IPRule.objects.create(
        cidr=cidr,
        action=action,
        reason=reason.strip()[:500],
        expires_at=expires_at,
        created_by=actor,
        alert=alert,
        source=source or (IPRuleSource.MANUAL if actor else IPRuleSource.AUTO),
    )
    _bump_version()
    if actor:
        record_admin_action(
            actor=actor,
            action='security_ip_rule_create',
            target_type='ip_rule',
            target_public_id=str(rule.pk),
            payload={'cidr': cidr, 'action': action, 'reason': rule.reason},
        )
    return rule


def auto_block_ip(ip, *, reason, minutes, alert=None):
    """Chặn tạm thời một IP do luật phát hiện; bỏ qua nếu IP đã bị chặn."""
    if not ip or minutes <= 0 or blocking_rule_id(ip):
        return None
    return create_ip_rule(
        actor=None,
        cidr=ip,
        action=IPRuleAction.BLOCK,
        reason=reason,
        expires_at=timezone.now() + timedelta(minutes=minutes),
        alert=alert,
        source=IPRuleSource.AUTO,
    )


def delete_ip_rule(*, actor, rule):
    if rule.action == IPRuleAction.ALLOW_ADMIN:
        actor_ip = request_fingerprint(current_request())['ip']
        _ensure_not_self_lockout(actor_ip, removing_allow_id=rule.pk)
    payload = {'cidr': rule.cidr, 'action': rule.action, 'reason': rule.reason}
    rule_id = rule.pk
    rule.delete()
    _bump_version()
    record_admin_action(
        actor=actor,
        action='security_ip_rule_delete',
        target_type='ip_rule',
        target_public_id=str(rule_id),
        payload=payload,
    )
