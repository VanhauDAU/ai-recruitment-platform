"""Vòng đời cảnh báo: gộp theo fingerprint, chuyển trạng thái, nâng thành sự cố."""

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from django.utils.translation import gettext as _

from apps.accounts.services import record_admin_action

from ..domain import (
    ACTIVE_STATUSES,
    ALERT_TRANSITIONS,
    INCIDENT_NOTICE_WINDOW,
    AlertSeverity,
    AlertStatus,
)
from ..models import SecurityAlert
from .notify import notify_alert

_SEVERITY_ORDER = list(AlertSeverity.values)


def raise_alert(*, rule, severity, fingerprint, user=None, ip=None, evidence=None):
    """Tạo cảnh báo mới hoặc gộp vào cảnh báo đang mở cùng fingerprint.

    Chỉ báo (realtime/Telegram) khi cảnh báo mới xuất hiện hoặc được nâng mức, để
    một đợt tấn công kéo dài không dội hàng trăm tin.
    """
    evidence = evidence or {}
    with transaction.atomic():
        alert = (
            SecurityAlert.objects.select_for_update()
            .filter(fingerprint=fingerprint, status__in=ACTIVE_STATUSES)
            .order_by('-id')
            .first()
        )
        if alert is None:
            alert = SecurityAlert.objects.create(
                rule=rule,
                severity=severity,
                fingerprint=fingerprint,
                user=user,
                ip=ip,
                evidence=evidence,
            )
            notify_alert(alert, is_new=True)
            return alert
        escalated = _SEVERITY_ORDER.index(severity) > _SEVERITY_ORDER.index(alert.severity)
        SecurityAlert.objects.filter(pk=alert.pk).update(
            occurrences=F('occurrences') + 1,
            last_seen_at=timezone.now(),
            evidence={**alert.evidence, **evidence},
            severity=severity if escalated else alert.severity,
        )
        alert.refresh_from_db()
        if escalated:
            notify_alert(alert, is_new=False)
    return alert


def transition_alert(*, actor, alert, action, note=''):
    allowed_from, target = ALERT_TRANSITIONS[action]
    with transaction.atomic():
        alert = SecurityAlert.objects.select_for_update().get(pk=alert.pk)
        if alert.status not in allowed_from:
            raise ValidationError(
                {'detail': _('Cảnh báo không ở trạng thái cho phép thao tác này.')}
            )
        previous = alert.status
        alert.status = target
        alert.handled_by = actor
        alert.handled_at = timezone.now()
        if note:
            alert.note = note.strip()[:1000]
        alert.save(update_fields=['status', 'handled_by', 'handled_at', 'note'])
        record_admin_action(
            actor=actor,
            action=f'security_alert_{action}',
            target_type='security_alert',
            target_public_id=str(alert.pk),
            payload={'rule': alert.rule, 'from': previous, 'to': target, 'note': alert.note},
        )
    notify_alert(alert, is_new=False, push_telegram=False)
    return alert


def escalate_to_incident(*, actor, alert, note=''):
    """Nâng thành sự cố dữ liệu cá nhân: mốc thông báo 72 giờ (Luật 91/2025/QH15, Nghị định 356/2025/NĐ-CP)."""
    with transaction.atomic():
        alert = SecurityAlert.objects.select_for_update().get(pk=alert.pk)
        if alert.incident_deadline is not None:
            raise ValidationError({'detail': _('Cảnh báo này đã được nâng thành sự cố.')})
        alert.incident_deadline = timezone.now() + INCIDENT_NOTICE_WINDOW
        alert.severity = AlertSeverity.CRITICAL
        if alert.status == AlertStatus.OPEN:
            alert.status = AlertStatus.ACKNOWLEDGED
        alert.handled_by = actor
        alert.handled_at = timezone.now()
        if note:
            alert.note = note.strip()[:1000]
        alert.save(
            update_fields=[
                'incident_deadline',
                'severity',
                'status',
                'handled_by',
                'handled_at',
                'note',
            ]
        )
        record_admin_action(
            actor=actor,
            action='security_alert_escalate',
            target_type='security_alert',
            target_public_id=str(alert.pk),
            payload={'rule': alert.rule, 'incident_deadline': alert.incident_deadline.isoformat()},
        )
    notify_alert(alert, is_new=False)
    return alert
