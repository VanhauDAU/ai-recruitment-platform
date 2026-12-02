"""Thiết bị TOTP của quản trị viên (ADR-0037)."""

from django.db import models

from .user import User


class AdminMfaDevice(models.Model):
    """Một ứng dụng xác thực cho mỗi tài khoản admin.

    ``secret_encrypted`` mã hóa Fernet bằng ``ADMIN_MFA_ENCRYPTION_KEY``. Mã dự phòng
    chỉ lưu băm (``make_password``), mỗi mã dùng một lần. ``last_used_step`` chặn dùng
    lại cùng một mã trong cửa sổ 30 giây.
    """

    user = models.OneToOneField(User, related_name='admin_mfa_device', on_delete=models.CASCADE)
    secret_encrypted = models.TextField()
    confirmed_at = models.DateTimeField(null=True, blank=True)
    last_used_step = models.BigIntegerField(null=True, blank=True)
    backup_code_hashes = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'mfa:{self.user_id}:{"on" if self.confirmed_at else "pending"}'
