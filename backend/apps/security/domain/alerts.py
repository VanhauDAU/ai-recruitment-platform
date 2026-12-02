"""Luật phát hiện, mức độ và vòng đời cảnh báo bảo mật (ADR-0037)."""

from datetime import timedelta

from django.db import models


class AlertRule(models.TextChoices):
    BRUTE_FORCE_ACCOUNT = 'brute_force_account', 'Dò mật khẩu một tài khoản'
    CREDENTIAL_STUFFING = 'credential_stuffing', 'Một IP thử nhiều tài khoản'
    PASSWORD_SPRAYING = 'password_spraying', 'Dò mật khẩu diện rộng'
    REFRESH_TOKEN_REUSE = 'refresh_token_reuse', 'Phát lại refresh token'
    ADMIN_NEW_LOCATION = 'admin_new_location', 'Quản trị viên đăng nhập từ nơi lạ'
    ADMIN_PROBING = 'admin_probing', 'Dò quyền API quản trị'
    THROTTLE_ABUSE = 'throttle_abuse', 'Liên tục vượt giới hạn tần suất'
    MFA_BRUTE_FORCE = 'mfa_brute_force', 'Dò mã xác thực hai bước'
    PII_MASS_ACCESS = 'pii_mass_access', 'Truy cập dữ liệu cá nhân hàng loạt'
    UPLOAD_MALWARE = 'upload_malware', 'Tệp tải lên chứa mã độc'


class AlertSeverity(models.TextChoices):
    LOW = 'low', 'Thấp'
    MEDIUM = 'medium', 'Trung bình'
    HIGH = 'high', 'Cao'
    CRITICAL = 'critical', 'Nghiêm trọng'


class AlertStatus(models.TextChoices):
    OPEN = 'open', 'Mới'
    ACKNOWLEDGED = 'acknowledged', 'Đang xử lý'
    RESOLVED = 'resolved', 'Đã xử lý'
    FALSE_POSITIVE = 'false_positive', 'Báo nhầm'


ACTIVE_STATUSES = (AlertStatus.OPEN, AlertStatus.ACKNOWLEDGED)
URGENT_SEVERITIES = (AlertSeverity.HIGH, AlertSeverity.CRITICAL)
# Mốc thông báo sự cố dữ liệu cá nhân 72 giờ (Luật 91/2025/QH15, Nghị định 356/2025/NĐ-CP).
INCIDENT_NOTICE_WINDOW = timedelta(hours=72)

ALERT_TRANSITIONS = {
    'acknowledge': ({AlertStatus.OPEN}, AlertStatus.ACKNOWLEDGED),
    'resolve': (set(ACTIVE_STATUSES), AlertStatus.RESOLVED),
    'false_positive': (set(ACTIVE_STATUSES), AlertStatus.FALSE_POSITIVE),
    'reopen': ({AlertStatus.RESOLVED, AlertStatus.FALSE_POSITIVE}, AlertStatus.OPEN),
}


class IPRuleAction(models.TextChoices):
    BLOCK = 'block', 'Chặn'
    ALLOW_ADMIN = 'allow_admin', 'Cho phép vào quản trị'


class IPRuleSource(models.TextChoices):
    MANUAL = 'manual', 'Thủ công'
    AUTO = 'auto', 'Tự động'
