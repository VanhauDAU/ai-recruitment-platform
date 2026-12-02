import hashlib
import hmac

from django.conf import settings


def hash_identifier(identifier):
    """HMAC của email/định danh đã chuẩn hóa; rỗng khi không có định danh."""
    value = (identifier or '').strip().lower()
    if not value:
        return ''
    return hmac.new(settings.SECRET_KEY.encode(), value.encode(), hashlib.sha256).hexdigest()
