"""Audit log and invitations for administrator accounts."""

from django.db import connection, models, transaction
from django.utils import timezone

from common.db.public_id import generate_public_id
from common.http.request_context import current_request, request_fingerprint

from ..domain.audit_chain import audit_row_hash
from .user import User

# Khóa advisory giữ thứ tự chèn để hai giao dịch đồng thời không cùng nối vào
# một dòng cuối và rẽ nhánh chuỗi băm.
_AUDIT_CHAIN_LOCK = 7_310_037


class AdminAccessAuditLogManager(models.Manager):
    def record(
        self,
        *,
        actor,
        action,
        target_type,
        target_public_id,
        payload=None,
        source='api',
        actor_identifier='',
    ):
        """Ghi một dòng nhật ký quản trị; app khác gọi qua đây để khỏi phụ thuộc
        ``apps.accounts.services`` (tránh vòng import với app được ghi nhật ký)."""
        return self.create(
            actor=actor,
            source=source,
            actor_identifier=actor_identifier or (actor.email if actor else ''),
            action=action,
            target_type=target_type,
            target_public_id=target_public_id,
            payload=payload or {},
        )


class AdminAccessAuditLog(models.Model):
    public_id = models.CharField(max_length=64, unique=True, editable=False)
    actor = models.ForeignKey(
        User,
        related_name='admin_access_audit_logs',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    source = models.CharField(max_length=20)
    actor_identifier = models.CharField(max_length=255, blank=True)
    action = models.CharField(max_length=64)
    target_type = models.CharField(max_length=32)
    target_public_id = models.CharField(max_length=64, blank=True)
    payload = models.JSONField(default=dict, blank=True)
    ip = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=400, blank=True)
    session_id = models.UUIDField(null=True, blank=True)
    prev_hash = models.CharField(max_length=64, blank=True)
    row_hash = models.CharField(max_length=64, blank=True)
    # Đặt trong save() trước khi băm, nên không dùng auto_now_add.
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    objects = AdminAccessAuditLogManager()

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['created_at'], name='admin_audit_created_idx'),
            # Per-account timeline: target_type='user' AND target_public_id=… newest first.
            models.Index(
                fields=['target_type', 'target_public_id', '-created_at'],
                name='admin_audit_target_time_idx',
            ),
        ]

    def __str__(self):
        return f'{self.action}:{self.target_type}:{self.target_public_id}'

    def save(self, *args, **kwargs):
        if self.pk is not None:
            raise RuntimeError('Nhật ký quản trị chỉ thêm, không được sửa.')
        if not self.public_id:
            self.public_id = generate_public_id('alog')
        if self.ip is None and not self.user_agent:
            fingerprint = request_fingerprint(current_request())
            self.ip = fingerprint['ip']
            self.user_agent = fingerprint['user_agent']
            self.session_id = self.session_id or fingerprint['session_id']
        with transaction.atomic():
            if connection.vendor == 'postgresql':
                with connection.cursor() as cursor:
                    cursor.execute('SELECT pg_advisory_xact_lock(%s)', [_AUDIT_CHAIN_LOCK])
            self.created_at = timezone.now()
            self.prev_hash = (
                AdminAccessAuditLog.objects.exclude(row_hash='')
                .order_by('-id')
                .values_list('row_hash', flat=True)
                .first()
                or ''
            )
            self.row_hash = self.compute_row_hash()
            super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise RuntimeError('Nhật ký quản trị chỉ được xóa bởi tác vụ dọn dữ liệu theo hạn lưu.')

    def compute_row_hash(self):
        return audit_row_hash(
            public_id=self.public_id,
            created_at=self.created_at,
            source=self.source,
            actor_identifier=self.actor_identifier,
            action=self.action,
            target_type=self.target_type,
            target_public_id=self.target_public_id,
            payload=self.payload,
            ip=self.ip,
            user_agent=self.user_agent,
            session_id=self.session_id,
            prev_hash=self.prev_hash,
        )


class AdminInvitation(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        ACCEPTED = 'accepted', 'Accepted'
        REVOKED = 'revoked', 'Revoked'
        EXPIRED = 'expired', 'Expired'

    public_id = models.CharField(max_length=64, unique=True, editable=False)
    user = models.ForeignKey(
        User,
        related_name='admin_invitations_received',
        on_delete=models.PROTECT,
    )
    invited_by = models.ForeignKey(
        User,
        related_name='admin_invitations_sent',
        on_delete=models.PROTECT,
        db_index=False,
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    reason = models.CharField(max_length=500)
    token_version = models.PositiveIntegerField(default=1)
    expires_at = models.DateTimeField()
    accepted_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', '-id']
        constraints = [
            models.UniqueConstraint(
                fields=['user'],
                condition=models.Q(status='pending'),
                name='uq_admin_invitation_pending_user',
            ),
        ]
        indexes = [
            models.Index(fields=['status', 'expires_at'], name='admin_invite_status_exp_idx'),
            models.Index(fields=['invited_by', 'status'], name='admin_invite_actor_status_idx'),
        ]

    def __str__(self):
        return f'{self.user.email}:{self.status}'

    def save(self, *args, **kwargs):
        if not self.public_id:
            self.public_id = generate_public_id('ainv')
        super().save(*args, **kwargs)
