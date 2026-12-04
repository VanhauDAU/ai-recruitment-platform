"""Email "Đăng nhập từ thiết bị mới" cho ứng viên và nhà tuyển dụng (ADR-0037).

Chỉ gửi khi tài khoản đã có lịch sử đăng nhập gần đây mà chưa từng thấy tổ hợp thiết bị
+ quốc gia này, để lần đăng nhập đầu tiên hay thiết bị quen không sinh email thừa.
"""

from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from django.utils.translation import gettext as _

from apps.sitecontent.selectors import get_string_setting, render_message_email
from common.i18n import recipient_language
from common.portal_paths import employer_app_url
from common.security.signals import emit_security_event

from ..models import AuthEmailJob, AuthSession, User
from .mailing import frontend_link, portal_email_context, security_footer, send_html_email

HISTORY = timedelta(days=90)
SECURITY_PATHS = {
    User.Role.CANDIDATE: '/tai-khoan/cai-dat-bao-mat',
    User.Role.EMPLOYER: '/cai-dat/mat-khau',
}


def is_new_device(session):
    history = AuthSession.objects.filter(
        user_id=session.user_id, created_at__gte=timezone.now() - HISTORY
    ).exclude(pk=session.pk)
    if not history.exists():
        return False
    return not history.filter(device_label=session.device_label, country=session.country).exists()


def notify_new_device(session, request):
    user = session.user
    if user.role not in SECURITY_PATHS or not settings.SECURITY_NEW_DEVICE_EMAIL_ENABLED:
        return
    if not is_new_device(session):
        return
    context = {
        'device': session.device_label,
        'ip': session.ip_address or '',
        'country': session.country,
        'occurred_at': timezone.localtime(session.created_at).strftime('%d/%m/%Y %H:%M'),
    }
    emit_security_event('new_device_login', request=request, user=user, metadata=context)
    from ..tasks.auth_email import queue_auth_email

    queue_auth_email(AuthEmailJob.Kind.NEW_DEVICE_NOTICE, user, context)


def security_link(user):
    path = SECURITY_PATHS.get(user.role, '/')
    if user.role == User.Role.EMPLOYER:
        return employer_app_url(path)
    return frontend_link(path)


def send_new_device_notice(user, context):
    with recipient_language(user):
        site_name = get_string_setting('site_name', 'ProCV')
        values = {
            'site_name': site_name,
            'device': context.get('device') or _('thiết bị không xác định'),
            'where': ' · '.join(filter(None, [context.get('ip'), context.get('country')])) or '—',
            'time': context.get('occurred_at') or '—',
        }
        link = security_link(user)
        subject = _('Đăng nhập %(site_name)s từ thiết bị mới') % values
        intro = _('Tài khoản của bạn vừa đăng nhập từ %(device)s (%(where)s) lúc %(time)s.')
        advice = _(
            'Nếu đó là bạn, không cần làm gì. Nếu không, hãy đổi mật khẩu ngay và đăng xuất các thiết bị khác.'
        )
        action = _('Kiểm tra bảo mật tài khoản')
        text, html = render_message_email(
            f'{intro % values}\n\n{advice}\n\n{action}: {link}',
            **portal_email_context(user),
            title=subject,
            preheader=intro % values,
            heading=subject,
            greeting=_('Xin chào %(name)s,') % {'name': user.full_name or user.email},
            paragraphs=[_('Tài khoản của bạn vừa đăng nhập từ một thiết bị mới.')],
            details=[
                (_('Thiết bị'), values['device']),
                (_('Địa chỉ IP · Quốc gia'), values['where']),
                (_('Thời gian'), values['time']),
                (_('Tài khoản'), user.email),
            ],
            notice={'tone': 'warning', 'body': advice},
            action_url=link,
            action_label=action,
            footer_reason=security_footer(),
        )
    send_html_email(kind='new_device_login', subject=subject, text=text, html=html, to=user.email)
