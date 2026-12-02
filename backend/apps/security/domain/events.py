"""Loại và mức độ của sự kiện bảo mật (ADR-0037)."""

from django.db import models


class EventKind(models.TextChoices):
    LOGIN_SUCCESS = 'login_success', 'Đăng nhập thành công'
    LOGIN_FAILED = 'login_failed', 'Đăng nhập thất bại'
    LOGOUT = 'logout', 'Đăng xuất'
    LOGOUT_ALL = 'logout_all', 'Đăng xuất mọi thiết bị'
    REFRESH_REUSE = 'refresh_reuse', 'Phát lại refresh token'
    PASSWORD_CHANGED = 'password_changed', 'Đổi mật khẩu'
    PASSWORD_RESET_REQUESTED = 'password_reset_requested', 'Yêu cầu đặt lại mật khẩu'
    PASSWORD_RESET_COMPLETED = 'password_reset_completed', 'Đặt lại mật khẩu'
    CAPTCHA_FAILED = 'captcha_failed', 'Captcha không đạt'
    CF_ACCESS_DENIED = 'cf_access_denied', 'Cloudflare Access từ chối'
    THROTTLE_BLOCKED = 'throttle_blocked', 'Bị giới hạn tần suất'
    ADMIN_PERMISSION_DENIED = 'admin_permission_denied', 'Bị từ chối quyền quản trị'
    IP_BLOCKED_REQUEST = 'ip_blocked_request', 'Yêu cầu từ IP bị chặn'
    MFA_FAILED = 'mfa_failed', 'Sai mã xác thực hai bước'
    MFA_ENROLLED = 'mfa_enrolled', 'Bật xác thực hai bước'
    MFA_RESET = 'mfa_reset', 'Đặt lại xác thực hai bước'
    SESSIONS_REVOKED = 'sessions_revoked', 'Thu hồi phiên hàng loạt'
    NEW_DEVICE_LOGIN = 'new_device_login', 'Đăng nhập từ thiết bị mới'
    PII_ACCESS = 'pii_access', 'Truy cập dữ liệu cá nhân'
    UPLOAD_MALWARE = 'upload_malware', 'Tệp tải lên chứa mã độc'


class Severity(models.TextChoices):
    INFO = 'info', 'Thông tin'
    LOW = 'low', 'Thấp'
    MEDIUM = 'medium', 'Trung bình'
    HIGH = 'high', 'Cao'
    CRITICAL = 'critical', 'Nghiêm trọng'


DEFAULT_SEVERITY = {
    EventKind.LOGIN_SUCCESS: Severity.INFO,
    EventKind.LOGIN_FAILED: Severity.LOW,
    EventKind.LOGOUT: Severity.INFO,
    EventKind.LOGOUT_ALL: Severity.INFO,
    EventKind.REFRESH_REUSE: Severity.HIGH,
    EventKind.PASSWORD_CHANGED: Severity.INFO,
    EventKind.PASSWORD_RESET_REQUESTED: Severity.INFO,
    EventKind.PASSWORD_RESET_COMPLETED: Severity.LOW,
    EventKind.CAPTCHA_FAILED: Severity.LOW,
    EventKind.CF_ACCESS_DENIED: Severity.MEDIUM,
    EventKind.THROTTLE_BLOCKED: Severity.LOW,
    EventKind.ADMIN_PERMISSION_DENIED: Severity.MEDIUM,
    EventKind.IP_BLOCKED_REQUEST: Severity.LOW,
    EventKind.MFA_FAILED: Severity.MEDIUM,
    EventKind.MFA_ENROLLED: Severity.INFO,
    EventKind.MFA_RESET: Severity.MEDIUM,
    EventKind.SESSIONS_REVOKED: Severity.MEDIUM,
    EventKind.NEW_DEVICE_LOGIN: Severity.LOW,
    EventKind.PII_ACCESS: Severity.INFO,
    EventKind.UPLOAD_MALWARE: Severity.CRITICAL,
}
