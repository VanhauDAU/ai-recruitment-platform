from django.conf import settings
from django.db import models

from ..domain import EventKind, Severity


class SecurityEvent(models.Model):
    """Một sự kiện bảo mật đã xảy ra; chỉ thêm, không sửa.

    Đăng nhập sai không lưu email thô: ``identifier_hash`` là HMAC của email đã
    chuẩn hóa, đủ để gom các lần thử cùng một danh tính mà không biến bảng này
    thành danh sách email bị dò.
    """

    kind = models.CharField(max_length=40, choices=EventKind.choices)
    severity = models.CharField(max_length=10, choices=Severity.choices, default=Severity.INFO)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        related_name='security_events',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        db_index=False,
    )
    identifier_hash = models.CharField(max_length=64, blank=True)
    portal = models.CharField(max_length=20, blank=True)
    ip = models.GenericIPAddressField(null=True, blank=True)
    country = models.CharField(max_length=2, blank=True)
    user_agent = models.CharField(max_length=400, blank=True)
    session_id = models.UUIDField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['kind', '-created_at'], name='security_event_kind_idx'),
            models.Index(fields=['ip', '-created_at'], name='security_event_ip_idx'),
            models.Index(fields=['user', '-created_at'], name='security_event_user_idx'),
            models.Index(fields=['created_at'], name='security_event_created_idx'),
        ]

    def __str__(self):
        return f'{self.kind}@{self.created_at:%Y-%m-%d %H:%M}'

    def save(self, *args, **kwargs):
        if self.pk is not None:
            raise RuntimeError('SecurityEvent là bản ghi chỉ thêm, không được sửa.')
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise RuntimeError('SecurityEvent chỉ được xóa bởi tác vụ dọn dữ liệu theo hạn lưu.')
