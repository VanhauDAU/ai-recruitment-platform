from django.utils.translation import gettext_lazy

from common.errors import DomainError

MESSAGES = {
    'google_not_configured': gettext_lazy('Hệ thống chưa cấu hình kết nối Google.'),
    'google_not_connected': gettext_lazy('Bạn chưa kết nối tài khoản Google.'),
    'google_reconnect_required': gettext_lazy(
        'Kết nối Google đã hết hạn hoặc bị thu hồi. Hãy kết nối lại.'
    ),
    'google_meet_unavailable': gettext_lazy(
        'Google chưa cho phép tạo phòng Meet bằng tài khoản này. Hãy thử lại sau.'
    ),
    'google_provider_error': gettext_lazy('Không gọi được Google. Hãy thử lại sau.'),
}
STATUS_BY_CODE = {
    'google_not_configured': 503,
    'google_not_connected': 409,
    'google_reconnect_required': 409,
    'google_meet_unavailable': 502,
    'google_provider_error': 502,
}


class GoogleIntegrationError(DomainError):
    """Lỗi tích hợp Google mà client xử lý theo ``code`` (ví dụ mời kết nối lại)."""

    def __init__(self, code):
        self.code = code
        self.status_code = STATUS_BY_CODE[code]
        super().__init__(code)

    def payload(self):
        return {'code': self.code, 'detail': str(MESSAGES[self.code])}
