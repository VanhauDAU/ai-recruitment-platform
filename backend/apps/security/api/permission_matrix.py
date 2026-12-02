"""Ma trận quyền quản trị sinh từ chính code (ADR-0018 + ADR-0037).

Duyệt URLconf dưới ``/api/admin/``, đọc ``require_superuser`` của từng view/action. Không
có bảng cấu hình riêng nên không thể lệch với điều code thực sự kiểm tra.
"""

import re

from django.urls import URLPattern, URLResolver, get_resolver

_SAFE = {'get', 'head', 'options'}


def _walk(patterns, prefix=''):
    for pattern in patterns:
        route = prefix + str(pattern.pattern)
        if isinstance(pattern, URLResolver):
            yield from _walk(pattern.url_patterns, route)
        elif isinstance(pattern, URLPattern):
            yield route, pattern.callback


def _requires_superuser(view_class, method, action):
    requirement = getattr(view_class, 'require_superuser', False)
    if isinstance(requirement, bool):
        return requirement
    if not isinstance(requirement, dict):
        return False
    return action in set(requirement.get('actions', ())) or method.upper() in {
        value.upper() for value in requirement.get('methods', ())
    }


def _clean(route):
    route = re.sub(r'\(\?P<(\w+)>[^)]*\)', r'{\1}', route)
    route = re.sub(r'<(?:\w+:)?(\w+)>', r'{\1}', route)
    return '/' + route.replace('^', '').replace('$', '').replace('\\Z', '')


def admin_permission_matrix():
    rows = {}
    for route, callback in _walk(get_resolver().url_patterns):
        if not route.startswith('api/admin/'):
            continue
        view_class = getattr(callback, 'cls', None)
        if view_class is None or '(?P<format>' in route:
            continue
        actions = getattr(callback, 'actions', None) or {
            method: method
            for method in ('get', 'post', 'put', 'patch', 'delete')
            if hasattr(view_class, method)
        }
        doc = (view_class.__doc__ or '').strip().splitlines()
        for method, action in actions.items():
            if method in {'head', 'options'}:
                continue
            path = _clean(route)
            rows[(path, method)] = {
                'path': path,
                'method': method.upper(),
                'action': action,
                'view': view_class.__name__,
                'description': doc[0] if doc else '',
                'write': method not in _SAFE,
                'superuser_only': _requires_superuser(view_class, method, action),
            }
    return sorted(rows.values(), key=lambda row: (row['path'], row['method']))
