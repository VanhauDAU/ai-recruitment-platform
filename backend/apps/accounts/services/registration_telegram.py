"""Send new portal registration notices to the configured Telegram group."""

from html import escape

from django.conf import settings
from django.db import transaction
from django.utils.translation import gettext as _

from common.http.telegram import send_telegram_message
from common.portal_paths import admin_app_path

from ..models import User

PORTAL_ROLES = (User.Role.CANDIDATE, User.Role.EMPLOYER)


def _telegram_enabled():
    return bool(settings.TELEGRAM_BOT_TOKEN and settings.TELEGRAM_FEEDBACK_CHAT_ID)


def queue_registration_notice(user):
    if not _telegram_enabled() or user.role not in PORTAL_ROLES:
        return

    from ..tasks import notify_registration_telegram

    user_id = user.pk
    transaction.on_commit(lambda: notify_registration_telegram.delay(user_id), robust=True)


def send_registration_to_telegram(user_id):
    if not _telegram_enabled():
        return False

    user = (
        User.objects.filter(pk=user_id, role__in=PORTAL_ROLES, is_deleted=False)
        .only('role', 'public_id')
        .first()
    )
    if user is None:
        return False

    if user.is_employer:
        title = _('Nhà tuyển dụng mới đăng ký')
        path = f'/nha-tuyen-dung/{user.public_id}'
    else:
        title = _('Ứng viên mới đăng ký')
        path = f'/tai-khoan/{user.public_id}'

    detail_url = settings.ADMIN_FRONTEND_URL.rstrip('/') + admin_app_path(path)
    account_code = _('Mã tài khoản %(code)s') % {'code': user.public_id}
    message = f'<b>{escape(title)}</b>\n<a href="{escape(detail_url)}">{escape(account_code)}</a>'
    return send_telegram_message(settings.TELEGRAM_FEEDBACK_CHAT_ID, message)
