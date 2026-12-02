"""Xác thực hai bước TOTP bắt buộc cho quản trị viên (ADR-0037).

Luồng đăng nhập admin: mật khẩu đúng → ``issue_challenge`` trả ``mfa_token`` (ký, hạn
5 phút, gắn IP + User-Agent) → ``verify_challenge`` nhận mã TOTP hoặc mã dự phòng rồi
mới phát token phiên. Admin chưa có thiết bị phải đăng ký ngay trong bước này.
"""

import base64
import hashlib
import secrets
from datetime import timedelta

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.core import signing
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext as _

from common.errors import DomainError
from common.http.request_context import request_fingerprint
from common.security.signals import emit_security_event

from ..domain import totp
from ..models import AdminMfaDevice, User
from .access import is_account_accessible
from .admin_audit import record_admin_action
from .auth_sessions import current_session
from .tokens import revoke_refresh_tokens

CHALLENGE_SALT = 'procv.admin-mfa.challenge'
CHALLENGE_MAX_AGE = 300
MAX_CHALLENGE_ATTEMPTS = 5


class AdminReauthRequired(DomainError):
    status_code = 403
    code = 'mfa_reauth_required'


def mfa_enforced():
    return settings.ADMIN_MFA_REQUIRED


def _fernet():
    key = settings.ADMIN_MFA_ENCRYPTION_KEY
    if not key:
        # Chỉ local/test: production.py bắt buộc khóa riêng.
        key = base64.urlsafe_b64encode(
            hashlib.sha256(settings.SECRET_KEY.encode()).digest()
        ).decode()
    return Fernet(key.encode())


def _encrypt(secret):
    return _fernet().encrypt(secret.encode()).decode()


def _decrypt(token):
    try:
        return _fernet().decrypt(token.encode()).decode()
    except InvalidToken as error:
        raise ValidationError(
            {'code': _('Không đọc được khóa xác thực hai bước. Liên hệ superuser để đặt lại.')}
        ) from error


def _client_hash(request):
    fingerprint = request_fingerprint(request)
    raw = f'{fingerprint["ip"] or ""}|{fingerprint["user_agent"]}'
    return hashlib.sha256(raw.encode()).hexdigest()[:32]


def confirmed_device(user):
    return AdminMfaDevice.objects.filter(user=user, confirmed_at__isnull=False).first()


def mfa_status(user):
    device = AdminMfaDevice.objects.filter(user=user).first()
    confirmed = bool(device and device.confirmed_at)
    return {
        'required': mfa_enforced(),
        'enabled': confirmed,
        'confirmed_at': device.confirmed_at if confirmed else None,
        'backup_codes_remaining': len(device.backup_code_hashes) if confirmed else 0,
    }


# ---- Bước hai của đăng nhập ----


def issue_challenge(user, request):
    payload = {
        'uid': user.pk,
        'rev': user.auth_revision,
        'cli': _client_hash(request),
        'n': secrets.token_hex(8),
    }
    return {
        'mfa_required': True,
        'mfa_token': signing.dumps(payload, salt=CHALLENGE_SALT),
        'enrollment_required': confirmed_device(user) is None,
    }


def _invalid_challenge():
    return ValidationError(
        {'mfa_token': _('Phiên xác thực hai bước đã hết hạn. Vui lòng đăng nhập lại.')}
    )


def _read_challenge(token, request):
    try:
        payload = signing.loads(token or '', salt=CHALLENGE_SALT, max_age=CHALLENGE_MAX_AGE)
    except signing.BadSignature as error:
        raise _invalid_challenge() from error
    if payload.get('cli') != _client_hash(request) or cache.get(f'admin_mfa:burned:{payload["n"]}'):
        raise _invalid_challenge()
    user = User.objects.filter(pk=payload['uid'], role=User.Role.ADMIN).first()
    if user is None or not is_account_accessible(user) or user.auth_revision != payload['rev']:
        raise _invalid_challenge()
    return user, payload['n']


def _register_failure(user, nonce, request):
    emit_security_event('mfa_failed', request=request, user=user, portal='admin')
    key = f'admin_mfa:attempts:{nonce}'
    attempts = cache.get_or_set(key, 0, CHALLENGE_MAX_AGE)
    try:
        attempts = cache.incr(key)
    except ValueError:
        attempts = attempts + 1
        cache.set(key, attempts, CHALLENGE_MAX_AGE)
    if attempts >= MAX_CHALLENGE_ATTEMPTS:
        cache.set(f'admin_mfa:burned:{nonce}', 1, CHALLENGE_MAX_AGE)
        raise ValidationError({'mfa_token': _('Sai mã quá nhiều lần. Vui lòng đăng nhập lại.')})
    raise ValidationError({'code': _('Mã xác thực không đúng hoặc đã hết hạn.')})


def start_enrollment(token, request):
    """Tạo khóa TOTP mới cho admin chưa có thiết bị; trả khóa + URI để quét QR."""
    user, _nonce = _read_challenge(token, request)
    if confirmed_device(user):
        raise ValidationError({'detail': _('Tài khoản đã bật xác thực hai bước.')})
    secret = totp.new_secret()
    AdminMfaDevice.objects.update_or_create(
        user=user,
        defaults={
            'secret_encrypted': _encrypt(secret),
            'confirmed_at': None,
            'last_used_step': None,
            'backup_code_hashes': [],
        },
    )
    return {
        'secret': secret,
        'otpauth_url': totp.provisioning_uri(
            secret, account=user.email, issuer=settings.ADMIN_MFA_ISSUER
        ),
    }


def _new_backup_codes(device):
    codes = totp.new_backup_codes()
    device.backup_code_hashes = [make_password(totp.normalize_backup_code(code)) for code in codes]
    return codes


def _consume_code(device, code, *, allow_backup=True):
    """True khi mã TOTP (chưa dùng) hoặc mã dự phòng hợp lệ; cập nhật trạng thái thiết bị."""
    step = totp.matching_step(
        _decrypt(device.secret_encrypted), code, after_step=device.last_used_step
    )
    if step is not None:
        device.last_used_step = step
        device.save(update_fields=['last_used_step', 'updated_at'])
        return True
    if not allow_backup:
        return False
    normalized = totp.normalize_backup_code(code)
    for stored in device.backup_code_hashes:
        if normalized and check_password(normalized, stored):
            device.backup_code_hashes = [
                value for value in device.backup_code_hashes if value != stored
            ]
            device.save(update_fields=['backup_code_hashes', 'updated_at'])
            return True
    return False


def verify_challenge(token, code, request):
    """Trả ``(user, backup_codes)``; ``backup_codes`` chỉ có khi vừa đăng ký xong."""
    user, nonce = _read_challenge(token, request)
    backup_codes = None
    with transaction.atomic():
        device = AdminMfaDevice.objects.select_for_update().filter(user=user).first()
        if device is None:
            raise ValidationError(
                {'detail': _('Cần quét mã QR để đăng ký ứng dụng xác thực trước.')}
            )
        enrolling = device.confirmed_at is None
        accepted = _consume_code(device, code, allow_backup=not enrolling)
        if accepted and enrolling:
            device.confirmed_at = timezone.now()
            backup_codes = _new_backup_codes(device)
            device.save(update_fields=['confirmed_at', 'backup_code_hashes', 'updated_at'])
    if not accepted:
        _register_failure(user, nonce, request)
    # Một challenge chỉ đổi được một phiên.
    cache.set(f'admin_mfa:burned:{nonce}', 1, CHALLENGE_MAX_AGE)
    if enrolling:
        emit_security_event('mfa_enrolled', request=request, user=user, portal='admin')
        record_admin_action(
            actor=user,
            action='self_mfa_enable',
            target_type='user',
            target_public_id=user.public_id,
        )
    return user, backup_codes


# ---- Tự quản lý và superuser ----


def regenerate_backup_codes(user, code, request):
    with transaction.atomic():
        device = (
            AdminMfaDevice.objects.select_for_update()
            .filter(user=user, confirmed_at__isnull=False)
            .first()
        )
        if device is None:
            raise ValidationError({'detail': _('Tài khoản chưa bật xác thực hai bước.')})
        accepted = _consume_code(device, code, allow_backup=False)
        if accepted:
            codes = _new_backup_codes(device)
            device.save(update_fields=['backup_code_hashes', 'updated_at'])
    if not accepted:
        emit_security_event('mfa_failed', request=request, user=user, portal='admin')
        raise ValidationError({'code': _('Mã xác thực không đúng hoặc đã hết hạn.')})
    record_admin_action(
        actor=user,
        action='self_mfa_backup_codes',
        target_type='user',
        target_public_id=user.public_id,
    )
    return codes


def reset_admin_mfa(*, actor, user, reason):
    """Xóa thiết bị TOTP và thu hồi mọi phiên: lần đăng nhập sau phải đăng ký lại."""
    if not user.is_admin_role:
        raise ValidationError({'detail': _('Chỉ tài khoản quản trị có xác thực hai bước.')})
    deleted, _rows = AdminMfaDevice.objects.filter(user=user).delete()
    revoke_refresh_tokens(user)
    payload = {'reason': (reason or '').strip()[:500], 'had_device': bool(deleted)}
    record_admin_action(
        actor=actor,
        action='reset_account_mfa',
        target_type='user',
        target_public_id=user.public_id,
        payload=payload,
        source='api' if actor else 'cli',
        actor_identifier='' if actor else 'manage.py',
    )
    emit_security_event('mfa_reset', user=user, portal='admin', metadata=payload)


# ---- Xác thực lại cho thao tác nhạy cảm ----


def reauthenticate(user, code, request):
    session = current_session(request, user)
    if session is None:
        raise ValidationError({'detail': _('Cần phiên đăng nhập hiện tại để xác thực lại.')})
    device = confirmed_device(user)
    if device is None or not _consume_code(device, code, allow_backup=False):
        emit_security_event('mfa_failed', request=request, user=user, portal='admin')
        raise ValidationError({'code': _('Mã xác thực không đúng hoặc đã hết hạn.')})
    session.reauthenticated_at = timezone.now()
    session.save(update_fields=['reauthenticated_at'])
    return session.reauthenticated_at


def require_recent_reauth(request):
    """Chặn thao tác nhạy cảm nếu phiên admin chưa xác thực lại trong ``ADMIN_REAUTH_MAX_AGE_MINUTES``."""
    if not mfa_enforced():
        return
    user = request.user
    session = current_session(request, user)
    limit = timedelta(minutes=settings.ADMIN_REAUTH_MAX_AGE_MINUTES)
    if (
        session is None
        or not session.reauthenticated_at
        or timezone.now() - session.reauthenticated_at > limit
    ):
        raise AdminReauthRequired(_('Nhập mã xác thực hai bước để tiếp tục thao tác này.'))
