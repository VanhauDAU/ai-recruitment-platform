"""Request đang xử lý, đọc được từ tầng service không nhận ``request``.

Dùng cho dữ liệu kỹ thuật đi kèm nhật ký (IP, User-Agent, phiên) để hàng chục
nơi gọi ``record_admin_action`` không phải truyền request xuống. Không dùng để
ra quyết định nghiệp vụ hay phân quyền.
"""

from contextvars import ContextVar

_current_request = ContextVar('procv_current_request', default=None)


def current_request():
    return _current_request.get()


class RequestContextMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        token = _current_request.set(request)
        try:
            return self.get_response(request)
        finally:
            _current_request.reset(token)


def request_fingerprint(request):
    """IP, User-Agent, mã phiên (``sid``) và quốc gia (header Cloudflare) của request."""
    from .client_ip import client_ip

    if request is None:
        return {'ip': None, 'user_agent': '', 'session_id': None, 'country': ''}
    auth = getattr(request, 'auth', None)
    session_id = None
    if auth is not None and hasattr(auth, 'get'):
        session_id = auth.get('sid') or None
    country = (request.META.get('HTTP_CF_IPCOUNTRY') or '').strip().upper()[:2]
    return {
        'ip': client_ip(request),
        'user_agent': (request.META.get('HTTP_USER_AGENT') or '')[:400],
        'session_id': session_id,
        'country': country if country.isalpha() else '',
    }
