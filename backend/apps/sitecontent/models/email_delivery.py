from datetime import timedelta

from django.db import models
from django.utils import timezone

from ..domain import EmailDeliveryPriority, EmailDeliveryStatus


class EmailDeliveryQuerySet(models.QuerySet):
    def sent_within(self, window, *, now=None):
        """Số email thật sự gửi đi trong ``window`` gần nhất (đúng với hạn mức nhà cung cấp)."""
        since = (now or timezone.now()) - window
        return self.filter(status=EmailDeliveryStatus.SENT, created_at__gte=since).count()

    def sent_last_24h(self, *, now=None):
        return self.sent_within(timedelta(hours=24), now=now)


class EmailDelivery(models.Model):
    """Một lần gọi ``send_html_email``: gửi, bỏ qua, hoãn hay lỗi.

    Không lưu địa chỉ người nhận, chỉ tên miền (đủ để thấy dồn vào @demo.local
    hay một nhà cung cấp hộp thư). Chỉ thêm; beat xóa theo hạn lưu.
    """

    kind = models.CharField(max_length=48)
    priority = models.CharField(max_length=16, choices=EmailDeliveryPriority.choices)
    status = models.CharField(max_length=16, choices=EmailDeliveryStatus.choices)
    recipient_domain = models.CharField(max_length=253, blank=True)
    error = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    objects = EmailDeliveryQuerySet.as_manager()

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['created_at'], name='email_delivery_created_idx'),
            models.Index(fields=['status', 'created_at'], name='email_delivery_status_idx'),
        ]

    def __str__(self):
        return f'{self.kind}:{self.status}@{self.created_at:%Y-%m-%d %H:%M}'
