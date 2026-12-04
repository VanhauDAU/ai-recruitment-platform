"""Welcome email sent once after a newly created account has a verified email."""

from django.conf import settings
from django.utils.translation import gettext as _

from apps.sitecontent.selectors import get_string_setting, interpolate_html, render_message_email
from common.email import EmailPriority
from common.i18n import recipient_language
from common.portal_paths import employer_app_path

from ..models import User
from .mailing import frontend_link, portal_email_context, send_html_email


def _candidate_welcome(user):
    destination = frontend_link('/hoan-thien-ho-so')
    site_name = get_string_setting('site_name', 'ProCV')
    support_email = get_string_setting('support_email', '')
    name = user.full_name or user.email
    action = _('Hoàn thiện thông tin tìm việc')
    values = {'site_name': site_name, 'name': name}
    subject = _('Chào mừng bạn đến với %(site_name)s') % values
    text = (
        _('Xin chào %(name)s,') % values
        + '\n\n'
        + _('Chào mừng bạn đến với %(site_name)s.') % values
        + f' {action}: {destination}\n\n'
        + _('Bạn nhận được email này vì vừa tạo tài khoản.')
        + ' '
        + _('Liên hệ hỗ trợ: %(support)s.')
        % {'support': support_email or _('bộ phận hỗ trợ của chúng tôi')}
    )
    return (
        subject,
        *render_message_email(
            text,
            **portal_email_context(user),
            title=subject,
            preheader=_('Hoàn thiện hồ sơ để nhận gợi ý việc làm phù hợp hơn.'),
            heading=_('Chào mừng bạn!'),
            greeting=interpolate_html(_('Xin chào <strong>%(name)s</strong>,'), values),
            paragraphs=[
                _(
                    'Cảm ơn bạn đã tạo tài khoản tại %(site_name)s. Hãy bắt đầu bằng cách hoàn thiện thông '
                    'tin để có trải nghiệm phù hợp hơn.'
                )
                % values
            ],
            action_url=destination,
            action_label=action,
            notes=[
                _('Nếu bạn không tạo tài khoản này, hãy bỏ qua email hoặc liên hệ %(support)s.')
                % {'support': support_email or _('bộ phận hỗ trợ')}
            ],
        ),
    )


def _employer_welcome(user, context):
    site_name = get_string_setting('site_name', 'ProCV')
    support_email = get_string_setting('support_email', 'support@procv.site')
    hotline = get_string_setting('hotline', '')
    zalo_url = get_string_setting('contact_zalo_url', '')
    destination = frontend_link(
        employer_app_path('/xac-thuc-tai-khoan'),
        base_url=settings.EMPLOYER_FRONTEND_URL,
    )
    name = user.full_name or user.email
    registration_method = (context or {}).get('registration_method', '')
    verification_note = (
        _('Google đã xác thực địa chỉ email cho tài khoản này.')
        if registration_method == User.Provider.GOOGLE
        else _('Địa chỉ email của tài khoản đã được xác thực thành công.')
    )
    values = {'site_name': site_name, 'name': name, 'code': user.public_id}
    subject = _('Chúc mừng %(name)s đã có tài khoản dành cho nhà tuyển dụng') % values
    support_parts = [part for part in (hotline, support_email, zalo_url) if part]
    support_text = ' · '.join(support_parts) or _('bộ phận hỗ trợ trên website')
    registered = _('Tài khoản Nhà tuyển dụng của Quý khách đã được đăng ký thành công.')
    text = (
        _('Kính gửi Quý khách hàng %(name)s - Mã NTD %(code)s,') % values
        + '\n\n'
        + _(
            'Cảm ơn Quý khách đã tin tưởng và lựa chọn %(site_name)s đồng hành trong quá trình '
            'tuyển dụng.'
        )
        % values
        + f' {registered} {verification_note}\n\n'
        + _('Tiếp tục thiết lập tài khoản: %(link)s') % {'link': destination}
        + '\n\n'
        + _('Hỗ trợ: %(contact)s') % {'contact': support_text}
    )
    support_rows = [
        (label, value)
        for label, value in (
            (_('Hotline CSKH:'), hotline),
            (_('Email CSKH:'), support_email),
            (_('Zalo CSKH:'), zalo_url),
        )
        if value
    ]
    return (
        subject,
        *render_message_email(
            text,
            **portal_email_context(user),
            title=subject,
            preheader=_(
                'Quý khách có thể tiếp tục hoàn thiện hồ sơ và các bước xác thực tài khoản.'
            ),
            heading=_('Chào mừng Quý khách đến với %(site_name)s') % values,
            greeting=interpolate_html(
                _(
                    'Kính gửi Quý khách hàng <strong>%(name)s</strong> — Mã NTD <strong>%(code)s</strong>,'
                ),
                values,
            ),
            paragraphs=[
                _(
                    'Cảm ơn Quý khách đã tin tưởng và lựa chọn %(site_name)s đồng hành trong quá trình '
                    'tuyển dụng.'
                )
                % values
                + f' {registered}',
                f'{verification_note} '
                + _('Quý khách có thể tiếp tục hoàn thiện hồ sơ và các bước xác thực tài khoản.'),
            ],
            details=[(_('Mã NTD'), user.public_id), (_('Email đăng nhập'), user.email)],
            action_url=destination,
            action_label=_('Tiếp tục thiết lập tài khoản'),
            notice={
                'title': _(
                    'Trong trường hợp cần hỗ trợ thêm thông tin, Quý khách vui lòng liên hệ:'
                ),
                'body': ' · '.join(f'{label} {value}' for label, value in support_rows)
                or _('bộ phận hỗ trợ trên website'),
            },
        ),
    )


def send_welcome_email(user, context=None):
    """Send a role-specific, low-risk welcome email after email verification."""
    with recipient_language(user):
        if user.role == User.Role.EMPLOYER:
            subject, text, html = _employer_welcome(user, context or {})
        else:
            subject, text, html = _candidate_welcome(user)
    send_html_email(
        kind='welcome',
        priority=EmailPriority.BULK,
        subject=subject,
        text=text,
        html=html,
        to=user.email,
    )
