"""Email delivery for administrator invitations."""

from django.conf import settings
from django.utils.translation import gettext as _

from apps.accounts.services.admin_invitation_tokens import create_admin_invitation_token
from apps.sitecontent.selectors import get_string_setting, interpolate_html, render_message_email
from common.i18n import recipient_language

from ..models import AdminInvitation
from .mailing import frontend_link, portal_email_context, security_footer, send_html_email


def admin_invitation_link(invitation):
    """Link đặt mật khẩu của lời mời (đúng phiên bản token hiện tại)."""
    return frontend_link(
        settings.ADMIN_INVITATION_PATH,
        base_url=settings.ADMIN_FRONTEND_URL,
        token=create_admin_invitation_token(invitation),
    )


def send_admin_invitation_email(invitation_public_id, token_version):
    invitation = (
        AdminInvitation.objects.select_related('user', 'invited_by')
        .filter(
            public_id=invitation_public_id,
            status=AdminInvitation.Status.PENDING,
            token_version=token_version,
        )
        .first()
    )
    if invitation is None:
        return
    link = admin_invitation_link(invitation)
    with recipient_language(invitation.user):
        subject, text, html = _invitation_content(invitation, link)
    send_html_email(
        kind='admin_invitation',
        subject=subject,
        text=text,
        html=html,
        to=invitation.user.email,
    )


def _invitation_content(invitation, link):
    site_name = get_string_setting('site_name', 'ProCV')
    values = {
        'site_name': site_name,
        'name': invitation.user.full_name or invitation.user.email,
        'inviter': invitation.invited_by.full_name or invitation.invited_by.email,
    }
    validity = _('Liên kết có hiệu lực trong 72 giờ và chỉ dùng được một lần.')
    subject = _('Lời mời tham gia hệ thống quản trị %(site_name)s') % values
    text = (
        _('Xin chào %(name)s,') % values
        + '\n\n'
        + _('%(inviter)s đã mời bạn tham gia hệ thống quản trị %(site_name)s.') % values
        + '\n'
        + _('Hoàn tất tài khoản tại: %(link)s') % {'link': link}
        + '\n\n'
        + validity
    )
    return (
        subject,
        *render_message_email(
            text,
            **portal_email_context(invitation.user),
            title=subject,
            preheader=validity,
            heading=_('Lời mời tham gia hệ thống quản trị'),
            greeting=interpolate_html(_('Xin chào <strong>%(name)s</strong>,'), values),
            paragraphs=[
                interpolate_html(
                    _('<strong>%(inviter)s</strong> đã mời bạn tham gia hệ thống quản trị.'), values
                )
            ],
            details=[
                (_('Email đăng nhập'), invitation.user.email),
                (_('Người mời'), values['inviter']),
            ],
            action_url=link,
            action_label=_('Hoàn tất tài khoản'),
            link_fallback=True,
            notice={'body': validity},
            footer_reason=security_footer(),
        ),
    )
