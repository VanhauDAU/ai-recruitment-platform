"""Gửi lỗi lên Sentry (chỉ khi có ``SENTRY_DSN``), không kèm dữ liệu cá nhân.

sentry-sdk 3.x bỏ ``send_default_pii`` và mặc định thu rộng: user, IP, body
request, cookie, query string, tham số SQL, tham số task Celery và biến cục bộ
không lọc. ``DATA_COLLECTION`` tắt từng nhóm đó. ``scrub_event`` (lỗi) và
``scrub_span`` (span) lọc thêm một lớp phòng khi SDK đổi mặc định: body
(mật khẩu, CV, OTP), query string (token đặt lại mật khẩu, mã OAuth), cookie,
header xác thực/IP và thông tin người dùng.
"""

FILTERED = '[Filtered]'

# Bổ sung cho denylist dựng sẵn của SDK (auth, token, secret, password, key,
# csrf, session, sid...). So khớp chuỗi con, không phân biệt hoa thường.
SENSITIVE_HEADER_TERMS = (
    'auth',
    'cookie',
    'csrf',
    'token',
    'session',
    'secret',
    'key',
    'forwarded',
    'real-ip',
    'client-ip',
    'connecting-ip',
)
# ``request``: repr của WSGIRequest chứa cả query string.
SENSITIVE_VARIABLE_TERMS = (
    'request',
    'cookie',
    'otp',
    'email',
    'phone',
    'ip_address',
    'remote_addr',
    'forwarded',
    'real_ip',
)

DATA_COLLECTION = {
    'user_info': False,
    'cookies': {'mode': 'off'},
    'http_headers': {'request': {'mode': 'denylist', 'terms': list(SENSITIVE_HEADER_TERMS)}},
    'http_bodies': [],
    'url_query_params': {'mode': 'off'},
    'database_query_data': False,
    'queues': False,
    'gen_ai': {'inputs': False, 'outputs': False},
    'stack_frame_variables': {'mode': 'denylist', 'terms': list(SENSITIVE_VARIABLE_TERMS)},
}

_HEADER_ATTRIBUTE_PREFIX = 'http.request.header.'
_QUERY_ATTRIBUTES = frozenset({'http.query', 'url.query'})
_IDENTITY_ATTRIBUTES = frozenset(
    {'client.address', 'user.id', 'user.name', 'user.email', 'user.ip_address'}
)


def _is_sensitive_header(name):
    lowered = name.lower()
    return any(term in lowered for term in SENSITIVE_HEADER_TERMS)


def _strip_query(url):
    return url.split('?', 1)[0].split('#', 1)[0]


def scrub_event(event, hint=None):
    event.pop('user', None)
    request = event.get('request')
    if isinstance(request, dict):
        request.pop('data', None)
        request.pop('cookies', None)
        if request.get('query_string'):
            request['query_string'] = FILTERED
        if isinstance(request.get('url'), str):
            request['url'] = _strip_query(request['url'])
        headers = request.get('headers')
        if isinstance(headers, dict):
            request['headers'] = {
                key: FILTERED if _is_sensitive_header(key) else value
                for key, value in headers.items()
            }
    return event


def scrub_span(span, hint=None):
    """``before_send_span`` không bỏ được span (3.x), chỉ sửa ``attributes``."""
    attributes = span.get('attributes')
    if not isinstance(attributes, dict):
        return span
    for key in list(attributes):
        if key in _IDENTITY_ATTRIBUTES:
            del attributes[key]
        elif key in _QUERY_ATTRIBUTES:
            attributes[key] = FILTERED
        elif key == 'url.full' and isinstance(attributes[key], str):
            attributes[key] = _strip_query(attributes[key])
        elif key.startswith(_HEADER_ATTRIBUTE_PREFIX) and _is_sensitive_header(
            key[len(_HEADER_ATTRIBUTE_PREFIX) :]
        ):
            attributes[key] = [FILTERED]
    return span


def init_sentry(*, dsn, environment, release, traces_sample_rate, transport=None):
    import sentry_sdk
    from sentry_sdk.integrations.celery import CeleryIntegration
    from sentry_sdk.integrations.django import DjangoIntegration

    sentry_sdk.init(
        dsn=dsn,
        environment=environment,
        release=release or None,
        integrations=[DjangoIntegration(), CeleryIntegration()],
        data_collection=DATA_COLLECTION,
        # 3.x vẫn đọc khóa này ở RequestExtractor: lớp chặn thứ hai cho body.
        max_request_body_size='never',
        before_send=scrub_event,
        before_send_span=scrub_span,
        traces_sample_rate=traces_sample_rate,
        transport=transport,
    )
