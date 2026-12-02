from django.conf import settings
from django.db import models

from ..domain import AlertRule, AlertSeverity, AlertStatus, IPRuleAction, IPRuleSource


class SecurityAlert(models.Model):
    """Một mối đe dọa đã phát hiện; các lần lặp lại gộp vào cùng ``fingerprint``."""

    rule = models.CharField(max_length=40, choices=AlertRule.choices)
    severity = models.CharField(max_length=10, choices=AlertSeverity.choices)
    status = models.CharField(max_length=20, choices=AlertStatus.choices, default=AlertStatus.OPEN)
    fingerprint = models.CharField(max_length=160)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        related_name='security_alerts',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    ip = models.GenericIPAddressField(null=True, blank=True)
    evidence = models.JSONField(default=dict, blank=True)
    occurrences = models.PositiveIntegerField(default=1)
    first_seen_at = models.DateTimeField(auto_now_add=True)
    last_seen_at = models.DateTimeField(auto_now_add=True)
    handled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        related_name='handled_security_alerts',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    handled_at = models.DateTimeField(null=True, blank=True)
    note = models.CharField(max_length=1000, blank=True)
    incident_deadline = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-last_seen_at', '-id']
        indexes = [
            models.Index(fields=['status', '-last_seen_at'], name='security_alert_status_idx'),
            models.Index(fields=['fingerprint', 'status'], name='security_alert_fp_idx'),
        ]

    def __str__(self):
        return f'{self.rule}:{self.fingerprint}'


class IPRule(models.Model):
    """Chặn một IP/dải IP, hoặc (allow_admin) giới hạn API quản trị vào các dải tin cậy."""

    cidr = models.CharField(max_length=64)
    action = models.CharField(
        max_length=20, choices=IPRuleAction.choices, default=IPRuleAction.BLOCK
    )
    reason = models.CharField(max_length=500)
    source = models.CharField(
        max_length=10, choices=IPRuleSource.choices, default=IPRuleSource.MANUAL
    )
    expires_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        related_name='security_ip_rules',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    alert = models.ForeignKey(
        SecurityAlert, related_name='ip_rules', on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [models.Index(fields=['action', 'expires_at'], name='security_iprule_active_idx')]

    def __str__(self):
        return f'{self.action}:{self.cidr}'
