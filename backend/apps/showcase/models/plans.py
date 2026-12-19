from django.db import models


class ShowcasePlannedCompany(models.Model):
    """Một công ty mô phỏng đã lên lịch: hồ sơ, NTD và mật khẩu (đã băm) soạn trước.

    Lên lịch trước để giao danh sách tài khoản (kèm ngày đăng nhập được) cho người demo;
    bộ mô phỏng tạo công ty khi tới ``scheduled_at``. Mật khẩu gốc không lưu ở đây.
    """

    scheduled_at = models.DateTimeField(db_index=True)
    spec = models.JSONField()
    company = models.OneToOneField(
        'employers.Company',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='showcase_plan',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    materialized_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['scheduled_at', 'id']

    def __str__(self):
        return f'{self.spec.get("company_name", "?")} @ {self.scheduled_at:%Y-%m-%d %H:%M}'
