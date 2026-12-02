"""Cache ngắn cho GET công khai trả cùng nội dung cho mọi người xem.

Khác ``cache_page`` của Django ở khóa cache: chỉ gồm host, path, ngôn ngữ và
các tham số query mà view thật sự đọc. Tham số lạ bị bỏ qua nên không ai tạo
được vô số bản cache bằng ``?x=<ngẫu nhiên>``. Host nằm trong khóa nên URL
media tuyệt đối trong response vẫn đúng domain của request.

``version_key`` gắn số phiên bản vào khóa: ``bump_public_cache_version`` làm mọi
bản cache của nhóm đó hết hiệu lực ngay (ví dụ tin bị ẩn phải biến mất khỏi danh
sách công khai tức thì, không đợi hết hạn).
"""

from functools import wraps
from hashlib import sha256

from django.core.cache import cache
from django.utils.cache import patch_cache_control
from django.utils.translation import get_language

PUBLIC_CACHE_SECONDS = 120


def _version_cache_key(name):
    return f'public-get-version:{name}'


def public_cache_version(name):
    """Current version of a cache group (starts at 1, never expires)."""
    return cache.get_or_set(_version_cache_key(name), 1, None)


def bump_public_cache_version(name):
    """Invalidate every cached response of the group ``name`` at once."""
    try:
        cache.incr(_version_cache_key(name))
    except ValueError:
        cache.set(_version_cache_key(name), 2, None)


def _cache_key(request, query_params, version='', normalizers=None):
    normalizers = normalizers or {}
    query = '&'.join(
        f'{name}={normalizers.get(name, str)(value)}'
        for name in sorted(query_params)
        for value in request.GET.getlist(name)
    )
    raw = '|'.join((request.get_host(), request.path, get_language() or '', query, str(version)))
    return f'public-get:{sha256(raw.encode()).hexdigest()}'


def cache_public_get(
    seconds=PUBLIC_CACHE_SECONDS,
    *,
    query_params=(),
    version_key=None,
    browser_cache=True,
    normalizers=None,
):
    """Class decorator: serve ``get`` from the cache for ``seconds``.

    ``query_params`` must list every query parameter the view reads;
    ``normalizers`` maps a parameter to the value the view really uses (two
    raw values that give the same response share one entry). Only
    successful responses are cached; they also tell browsers and Cloudflare
    they may keep the copy for the same time. Only for views whose output does
    not depend on the account or cookies of the visitor.
    """

    def decorate(view_class):
        original_get = view_class.get

        @wraps(original_get)
        def get(self, request, *args, **kwargs):
            version = public_cache_version(version_key) if version_key else ''
            key = _cache_key(request, query_params, version, normalizers)
            cached = cache.get(key)
            if cached is not None:
                return cached
            response = original_get(self, request, *args, **kwargs)
            if response.status_code != 200:
                return response
            if browser_cache:
                patch_cache_control(response, public=True, max_age=seconds)
            if callable(getattr(response, 'render', None)):
                # DRF renders after the view returns; store the rendered bytes.
                # The callback must return None: Django replaces the response
                # with any other return value, and django-redis ``set`` returns True.
                def store(rendered):
                    cache.set(key, rendered, seconds)

                response.add_post_render_callback(store)
            else:
                cache.set(key, response, seconds)
            return response

        view_class.get = get
        return view_class

    return decorate
