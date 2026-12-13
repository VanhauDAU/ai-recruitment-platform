from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy

from common.db.public_id import generate_public_id


class GoogleConnection(models.Model):
    """Tài khoản Google nhà tuyển dụng kết nối để tạo link Google Meet (ADR-0047).

    Chỉ giữ refresh token đã mã hóa; ngắt kết nối thì thu hồi ở Google và xóa hàng.
    """

    class Status(models.TextChoices):
        CONNECTED = 'connected', gettext_lazy('Đang kết nối')
        EXPIRED = 'expired', gettext_lazy('Hết hạn, cần kết nối lại')

    public_id = models.CharField(max_length=50, unique=True, editable=False)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='google_connection'
    )
    google_sub = models.CharField(max_length=64)
    google_email = models.EmailField(max_length=254)
    scopes = models.CharField(max_length=500)
    refresh_token_ciphertext = models.TextField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.CONNECTED)
    last_error_code = models.CharField(max_length=64, blank=True)
    connected_at = models.DateTimeField()
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'google:{self.google_email}'

    def save(self, *args, **kwargs):
        if not self.public_id:
            self.public_id = generate_public_id('ggc')
        super().save(*args, **kwargs)
