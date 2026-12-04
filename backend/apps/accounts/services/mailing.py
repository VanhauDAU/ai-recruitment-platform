"""Shared email delivery helpers for authentication workflows."""

from urllib.parse import urlencode

from django.conf import settings
from django.utils.translation import gettext as _

from apps.sitecontent.selectors import email_sender
from common.email import EmailPriority
from common.email import send_html_email as send_email
from common.portal_paths import admin_app_path, employer_marketing_url


def frontend_link(path, *, base_url=None, **query):
    base = (base_url or settings.FRONTEND_URL).rstrip('/')
    suffix = f'?{urlencode(query)}' if query else ''
    return f'{base}{path}{suffix}'


def portal_email_context(user):
    """Nhãn header và trang chủ cổng của người nhận (gọi trong ngôn ngữ người nhận)."""
    if user.is_admin_role:
        return {
            'header_label': _('Tài khoản Quản trị'),
            'home_url': frontend_link(admin_app_path(), base_url=settings.ADMIN_FRONTEND_URL),
        }
    if user.role == user.Role.EMPLOYER:
        return {'header_label': _('Tài khoản Nhà tuyển dụng'), 'home_url': employer_marketing_url()}
    return {'header_label': _('Tài khoản Ứng viên'), 'home_url': frontend_link('/')}


def security_footer():
    """Lý do nhận email ở chân thư của email bảo mật (không có nút tắt)."""
    return _(
        'Đây là email bảo mật gửi tự động để bảo vệ tài khoản của bạn, không thể tắt trong cài đặt.'
    )


def send_html_email(*, kind, subject, text, html, to, priority=EmailPriority.CRITICAL):
    """Email tài khoản/bảo mật: mặc định ưu tiên ``critical`` (luôn gửi kể cả khi gần cạn ngân sách)."""
    return send_email(
        kind=kind,
        priority=priority,
        subject=subject,
        text=text,
        html=html,
        to=to,
        **email_sender(),
    )
