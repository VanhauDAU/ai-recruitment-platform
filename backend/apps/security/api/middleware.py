"""Chặn request từ IP bị chặn và giới hạn API quản trị theo quy tắc ``allow_admin``."""

from django.conf import settings
from django.http import JsonResponse
from django.utils.translation import gettext as _

from common.http.client_ip import client_ip
from common.security.signals import emit_security_event

from ..services import admin_ip_allowed, blocking_rule_id

_EXEMPT_PREFIXES = ('/api/health/',)


class IPRuleMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path
        if (
            not settings.SECURITY_IP_RULES_ENABLED
            or not path.startswith('/api/')
            or path.startswith(_EXEMPT_PREFIXES)
        ):
            return self.get_response(request)
        ip = client_ip(request)
        rule_id = blocking_rule_id(ip)
        if rule_id is None and path.startswith('/api/admin/') and not admin_ip_allowed(ip):
            rule_id = 'allow_admin'
        if rule_id is None:
            return self.get_response(request)
        emit_security_event(
            'ip_blocked_request',
            request=request,
            metadata={'path': path[:200], 'rule': str(rule_id)},
        )
        return JsonResponse(
            {'code': 'ip_blocked', 'detail': _('Địa chỉ IP của bạn đang bị chặn truy cập.')},
            status=403,
        )
