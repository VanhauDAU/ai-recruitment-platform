"""Loại, mức ưu tiên và trạng thái của nhật ký gửi email (ADR-0022: domain thuần)."""

from django.db import models
from django.utils.translation import gettext_lazy as _

from common.email import EmailPriority, EmailStatus


class EmailDeliveryPriority(models.TextChoices):
    CRITICAL = EmailPriority.CRITICAL, _('Quan trọng')
    TRANSACTIONAL = EmailPriority.TRANSACTIONAL, _('Giao dịch')
    BULK = EmailPriority.BULK, _('Hàng loạt')


class EmailDeliveryStatus(models.TextChoices):
    SENT = EmailStatus.SENT, _('Đã gửi')
    SKIPPED = EmailStatus.SKIPPED, _('Bỏ qua')
    DEFERRED = EmailStatus.DEFERRED, _('Hoãn')
    FAILED = EmailStatus.FAILED, _('Lỗi')


# Mã ``kind`` truyền vào ``send_html_email`` ở từng nơi gọi → nhãn trên trang admin.
EMAIL_KIND_LABELS = {
    'email_verification': _('Xác thực email'),
    'email_change_notice': _('Báo đổi email'),
    'account_status_notice': _('Báo trạng thái tài khoản'),
    'password_reset': _('Đặt lại mật khẩu'),
    'password_setup_code': _('Mã đặt mật khẩu'),
    'new_device_login': _('Đăng nhập thiết bị mới'),
    'admin_invitation': _('Lời mời quản trị'),
    'welcome': _('Chào mừng'),
    'employer_verification_result': _('Kết quả xác thực NTD'),
    'candidate_notification': _('Thông báo ứng viên'),
    'candidate_notification_digest': _('Thông báo ứng viên (gom)'),
    'auto_rejection_result': _('Kết quả tự từ chối'),
    'review_invitation': _('Mời đánh giá ứng viên'),
    'review_invitation_reminder': _('Nhắc đánh giá ứng viên'),
    'new_application': _('Hồ sơ ứng tuyển mới'),
    'new_application_digest': _('Hồ sơ ứng tuyển mới (gom)'),
    'recruiter_reminder_digest': _('Nhắc NTD tổng hợp hằng ngày'),
    'interview_calendar': _('Lịch phỏng vấn'),
    'unread_messages': _('Tin nhắn chưa đọc'),
    'job_digest': _('Gợi ý việc làm'),
    'campaign_weekly_report': _('Báo cáo tuần chiến dịch'),
}


def email_kind_label(kind):
    label = EMAIL_KIND_LABELS.get(kind)
    return str(label) if label else kind


# Ngân sách email theo ngày: tỉ lệ đã dùng mà từ đó mức ưu tiên bị hoãn.
# ``critical`` (OTP, mật khẩu, xác thực, bảo mật) không bao giờ bị hoãn.
DEFAULT_EMAIL_DAILY_BUDGET = 100
PRIORITY_CEILINGS = {EmailPriority.TRANSACTIONAL: 0.9, EmailPriority.BULK: 0.6}
# Lý do hoãn ghi vào cột ``error``.
DAILY_BUDGET = 'daily_budget'
PROVIDER_PAUSED = 'provider_quota_paused'
# Nhà cung cấp báo hết hạn mức: tạm dừng email không quan trọng một giờ rồi thử lại.
PROVIDER_PAUSE_KEY = 'email:provider-quota-paused'
PROVIDER_PAUSE_SECONDS = 60 * 60
