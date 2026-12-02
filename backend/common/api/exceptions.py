"""Exception handler chung của API (``REST_FRAMEWORK['EXCEPTION_HANDLER']``).

View không tự ``try/except`` để đổi kiểu lỗi:

* ``django.core.exceptions.ValidationError`` từ model/service thành 400 — lỗi
  theo field giữ dạng ``{field: [..]}``, lỗi chung thành ``{"detail": [..]}``;
* ``DomainError`` (lỗi nghiệp vụ có mã HTTP riêng, ví dụ xung đột phiên bản)
  trả nguyên ``payload()``. Khác ``APIException``, giá trị không bị ép thành
  chuỗi, nên số và object lồng giữ đúng kiểu.
"""

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework.exceptions import PermissionDenied, Throttled, ValidationError
from rest_framework.response import Response

from common.errors import DomainError
from common.security.signals import emit_security_event


def django_validation_detail(error):
    if hasattr(error, 'error_dict'):
        return error.message_dict
    return {'detail': error.messages}


def api_exception_handler(exc, context):
    # Nạp trong hàm: ``rest_framework.views`` đọc DEFAULT_AUTHENTICATION_CLASSES lúc
    # import, kéo theo accounts -> services; nạp ở module sẽ tạo vòng import với
    # services đang import ``common.errors`` qua module này.
    from rest_framework.views import exception_handler as drf_exception_handler

    _report_security_signal(exc, context)
    if isinstance(exc, DomainError):
        return Response(exc.payload(), status=exc.status_code)
    if isinstance(exc, DjangoValidationError):
        exc = ValidationError(django_validation_detail(exc))
    return drf_exception_handler(exc, context)


def _report_security_signal(exc, context):
    """Throttle chặn và 403 ở API quản trị là tín hiệu dò quét đáng lưu lại."""
    request = context.get('request')
    view = context.get('view')
    if isinstance(exc, Throttled):
        emit_security_event(
            'throttle_blocked',
            request=request,
            user=getattr(request, 'user', None),
            metadata={
                'scope': getattr(view, 'throttle_scope', '') or 'default',
                'path': getattr(request, 'path', '')[:200],
                'wait': exc.wait,
            },
        )
    elif isinstance(exc, PermissionDenied) and getattr(request, 'path', '').startswith(
        '/api/admin/'
    ):
        emit_security_event(
            'admin_permission_denied',
            request=request,
            user=getattr(request, 'user', None),
            metadata={'path': request.path[:200], 'method': request.method},
        )
