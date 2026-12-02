"""Vòng đời phiên đăng nhập theo thiết bị (AuthSession).

Bảng `AuthSession` là nguồn enforcement cho phiên thiết bị. Một thiết bị được
nhận diện trong phạm vi một tài khoản/cổng bằng IP và User-Agent; đăng nhập lại
từ cùng dấu hiệu sẽ cập nhật phiên có sẵn thay vì thêm dòng mới. `id` được nhúng
vào JWT dưới claim ``sid``. Refresh xoay vòng cập nhật ``refresh_jti``; access
token bị từ chối ngay khi phiên revoked, idle/absolute-expired hoặc tài khoản
không còn được phép truy cập. Ngưỡng idle/absolute khác nhau theo cổng
(``session_policy``) và được kiểm ở CẢ access lẫn refresh: frontend chỉ refresh
khi gặp 401, nên nếu refresh không kiểm idle thì access token hết hạn trước ngưỡng
idle sẽ luôn được làm mới và phiên không bao giờ hết hạn vì không hoạt động.
"""

from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound
from rest_framework_simplejwt.exceptions import TokenBackendError, TokenError
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.state import token_backend
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.utils import datetime_from_epoch

from common.http.client_ip import client_ip as _client_ip
from common.http.request_context import request_fingerprint
from common.security.signals import emit_security_event

from ..models import AuthSession, User
from .admin_audit import record_admin_self_action
from .refresh_cookies import refresh_from_request
from .session_policy import policy_for

SID_CLAIM = 'sid'
AUTH_REVISION_CLAIM = 'auth_rev'
_RETIRED_JTI_PREFIX = 'auth_session:retired-jti:'


def _remember_retired_jti(jti):
    """Đánh dấu một jti vừa bị thay thế một cách hợp lệ.

    Không phải lần nào token cũ xuất hiện lại cũng là bị đánh cắp. Hai trường
    hợp lành tính xảy ra thường xuyên: hai tab cùng refresh một lúc (bên thua
    cầm đúng token vừa bị xoay), và đăng nhập lại từ cùng thiết bị (phiên được
    gộp, token cũ bị vô hiệu ngay). Cả hai đều diễn ra trong vài mili giây, nên
    một khoảng ân hạn ngắn tách được chúng khỏi việc dùng lại token bị trộm —
    thứ luôn xảy ra rất lâu sau lần xoay vòng.
    """
    if jti:
        cache.set(f'{_RETIRED_JTI_PREFIX}{jti}', 1, settings.AUTH_REFRESH_REUSE_GRACE_SECONDS)


def _was_recently_retired(jti):
    return bool(jti) and cache.get(f'{_RETIRED_JTI_PREFIX}{jti}') is not None


def _user_agent(request):
    return request.META.get('HTTP_USER_AGENT', '') if request is not None else ''


def parse_device_label(user_agent):
    """Nhãn thiết bị gọn cho người dùng, suy từ User-Agent (không cần thư viện ngoài)."""
    if not user_agent:
        return _('Thiết bị không xác định')
    ua = user_agent.lower()
    if 'edg/' in ua or 'edge' in ua:
        browser = 'Edge'
    elif 'opr/' in ua or 'opera' in ua:
        browser = 'Opera'
    elif 'chrome' in ua and 'chromium' not in ua:
        browser = 'Chrome'
    elif 'firefox' in ua:
        browser = 'Firefox'
    elif 'safari' in ua:
        browser = 'Safari'
    else:
        browser = _('Trình duyệt khác')

    if 'iphone' in ua or 'ipad' in ua or 'ios' in ua:
        os_name = 'iOS'
    elif 'android' in ua:
        os_name = 'Android'
    elif 'windows' in ua:
        os_name = 'Windows'
    elif 'mac os' in ua or 'macintosh' in ua:
        os_name = 'macOS'
    elif 'linux' in ua:
        os_name = 'Linux'
    else:
        os_name = _('Hệ điều hành khác')

    return _('%(browser)s trên %(os)s') % {'browser': browser, 'os': os_name}


def _ensure_outstanding(token):
    """Đảm bảo OutstandingToken tồn tại cho jti để có thể thu hồi theo jti sau này.

    `RefreshToken.for_user` ghi lúc phát lần đầu, nhưng token XOAY VÒNG không được
    ghi lại — nếu thiếu thì thu hồi-theo-jti sẽ vô hiệu."""
    OutstandingToken.objects.get_or_create(
        jti=token[api_settings.JTI_CLAIM],
        defaults={
            'user_id': token.get(api_settings.USER_ID_CLAIM),
            'token': str(token),
            'created_at': timezone.now(),
            'expires_at': datetime_from_epoch(token['exp']),
        },
    )


def start_session(user, refresh, request, *, auth_method='password', oauth_provider=''):
    """Khởi tạo hoặc cập nhật phiên của cùng thiết bị rồi gắn claim ``sid``.

    Không gộp chỉ theo IP: nhiều người hoặc thiết bị có thể cùng Wi-Fi/NAT. Khi
    thiếu IP/User-Agent (ví dụ tác vụ hệ thống/test), luôn tạo phiên độc lập để
    không suy đoán sai danh tính thiết bị.
    """
    client_ip = _client_ip(request)
    user_agent = _user_agent(request)[:400]
    now = timezone.now()
    expires_at = now + policy_for(user.role).max_age
    new_jti = refresh[api_settings.JTI_CLAIM]

    is_new_session = False
    with transaction.atomic():
        matches = []
        if client_ip and user_agent:
            matches = list(
                AuthSession.objects.select_for_update()
                .filter(
                    user=user,
                    portal=user.role,
                    auth_revision=user.auth_revision,
                    ip_address=client_ip,
                    user_agent=user_agent,
                    revoked_at__isnull=True,
                    expires_at__gt=now,
                )
                .order_by('-last_seen_at')
            )

        if matches:
            session = matches[0]
            # Các bản ghi cũ từ trước khi có cơ chế gộp không còn là phiên hợp lệ.
            for duplicate in matches[1:]:
                revoke_session(duplicate)
            _remember_retired_jti(session.refresh_jti)
            _blacklist_jti(session.refresh_jti)
            session.refresh_jti = new_jti
            session.auth_method = auth_method
            session.oauth_provider = oauth_provider
            session.auth_revision = user.auth_revision
            session.device_label = parse_device_label(user_agent)
            session.last_seen_at = now
            session.reauthenticated_at = now
            session.expires_at = expires_at
            session.save(
                update_fields=[
                    'refresh_jti',
                    'auth_method',
                    'oauth_provider',
                    'auth_revision',
                    'device_label',
                    'last_seen_at',
                    'reauthenticated_at',
                    'expires_at',
                ]
            )
        else:
            session = AuthSession.objects.create(
                user=user,
                portal=user.role,
                refresh_jti=new_jti,
                auth_method=auth_method,
                oauth_provider=oauth_provider,
                auth_revision=user.auth_revision,
                device_label=parse_device_label(user_agent),
                user_agent=user_agent,
                ip_address=client_ip,
                country=request_fingerprint(request)['country'],
                expires_at=expires_at,
            )
            is_new_session = True
    refresh[SID_CLAIM] = str(session.id)
    if is_new_session and request is not None:
        from .new_device import notify_new_device

        notify_new_device(session, request)
    emit_security_event(
        'login_success',
        request=request,
        user=user,
        metadata={
            'session_id': str(session.id),
            'auth_method': auth_method,
            'oauth_provider': oauth_provider,
        },
    )
    return session


def rotate_session(session, new_refresh_str):
    """Đồng bộ phiên khi refresh xoay vòng: chuyển sang jti mới + bump last_seen."""
    new_refresh = RefreshToken(new_refresh_str)
    _ensure_outstanding(new_refresh)
    new_jti = new_refresh[api_settings.JTI_CLAIM]
    _remember_retired_jti(session.refresh_jti)
    session.refresh_jti = new_jti
    session.last_seen_at = timezone.now()
    session.save(update_fields=['refresh_jti', 'last_seen_at'])
    return session


def locked_refresh_session(*, sid, user, refresh_jti, auth_revision):
    """Lock and return the exact live session represented by a refresh JWT.

    A session past its portal's idle timeout is revoked here and ``None`` is
    returned, exactly as an access token would be refused.
    """
    if not sid:
        return None
    now = timezone.now()
    session = (
        AuthSession.objects.select_for_update()
        .filter(
            id=sid,
            user=user,
            refresh_jti=refresh_jti,
            auth_revision=auth_revision,
            revoked_at__isnull=True,
            expires_at__gt=now,
        )
        .first()
    )
    if session is not None and policy_for(user.role).is_idle(session.last_seen_at, now):
        revoke_session(session)
        return None
    return session


def is_session_live(*, sid, user, auth_revision):
    """Read-only twin of ``active_session_for_access`` for long-lived sockets.

    It never touches ``last_seen_at``: an open websocket is not user activity,
    so a tab left alone still reaches the idle timeout like any other client.
    """
    if not sid or user is None or auth_revision != user.auth_revision:
        return False
    now = timezone.now()
    sessions = AuthSession.objects.filter(
        id=sid,
        user=user,
        portal=user.role,
        auth_revision=auth_revision,
        revoked_at__isnull=True,
        expires_at__gt=now,
    )
    idle_timeout = policy_for(user.role).idle_timeout
    if idle_timeout is not None:
        sessions = sessions.filter(last_seen_at__gt=now - idle_timeout)
    return sessions.exists()


def active_session_for_access(*, sid, user, auth_revision):
    """Enforce immediate access-token revocation and idle/absolute timeouts."""
    if not sid:
        return None
    session = AuthSession.objects.filter(
        id=sid,
        user=user,
        portal=user.role,
        auth_revision=auth_revision,
        revoked_at__isnull=True,
        expires_at__gt=timezone.now(),
    ).first()
    if session is None:
        return None

    now = timezone.now()
    if policy_for(user.role).is_idle(session.last_seen_at, now):
        revoke_session(session)
        return None

    touch_interval = settings.AUTH_SESSION_TOUCH_INTERVAL_SECONDS
    if touch_interval <= 0 or session.last_seen_at <= now - timedelta(seconds=touch_interval):
        AuthSession.objects.filter(pk=session.pk, revoked_at__isnull=True).update(last_seen_at=now)
        session.last_seen_at = now
    return session


def current_session(request, user):
    """Phiên thiết bị đang giữ ĐỒNG THỜI access token (`sid`) và refresh cookie.

    Thao tác nhạy cảm không được tin mỗi access token: kẻ chiếm được token vẫn
    thiếu cookie `HttpOnly`. Trả ``None`` khi thiếu một trong hai, khi hai bên
    trỏ về phiên/tài khoản khác nhau, hoặc khi phiên đã bị thu hồi/hết hạn.
    """
    sid = request.auth.get(SID_CLAIM) if request.auth else None
    refresh_string = refresh_from_request(request, user=user)
    if not sid or not refresh_string:
        return None
    try:
        refresh = RefreshToken(refresh_string)
    except TokenError:
        return None
    if refresh.get(SID_CLAIM) != sid:
        return None
    if str(refresh.get(api_settings.USER_ID_CLAIM)) != str(user.pk):
        return None
    access_revision = request.auth.get(AUTH_REVISION_CLAIM, 1) if request.auth else 1
    refresh_revision = refresh.get(AUTH_REVISION_CLAIM, 1)
    if access_revision != user.auth_revision or refresh_revision != user.auth_revision:
        return None
    return (
        active_sessions(user)
        .filter(
            id=sid,
            refresh_jti=refresh[api_settings.JTI_CLAIM],
            auth_revision=user.auth_revision,
        )
        .first()
    )


def is_recent_oauth_reauthentication(session):
    return bool(
        session
        and session.auth_method == 'oauth'
        and session.reauthenticated_at
        and session.reauthenticated_at
        > timezone.now() - timedelta(seconds=settings.AUTH_REAUTH_MAX_AGE_SECONDS)
    )


def is_recent_google_sign_in(session):
    """Phiên được mở bằng chính một lần đăng nhập Google còn đủ mới.

    ``reauthenticated_at`` chỉ đổi ở ``start_session``; refresh xoay vòng không
    làm mới nó, nên phiên cũ được refresh vẫn bị coi là cũ.
    """
    return bool(
        session
        and session.auth_method == 'oauth'
        and session.oauth_provider == User.Provider.GOOGLE
        and session.reauthenticated_at
        > timezone.now() - timedelta(seconds=settings.PASSWORD_SETUP_GOOGLE_MAX_AGE_SECONDS)
    )


def _blacklist_jti(jti):
    outstanding = OutstandingToken.objects.filter(jti=jti).first()
    if outstanding:
        BlacklistedToken.objects.get_or_create(token=outstanding)


def revoke_session(session):
    """Thu hồi một phiên: blacklist refresh token của nó + đánh dấu revoked."""
    if session.revoked_at is None:
        session.revoked_at = timezone.now()
        session.save(update_fields=['revoked_at'])
    _blacklist_jti(session.refresh_jti)


def revoke_reused_refresh(raw_refresh):
    """Thu hồi phiên khi một refresh token đã xoay vòng bị phát lại.

    Rotation nghĩa là mỗi refresh token chỉ dùng được đúng một lần. Bản cũ xuất
    hiện lần thứ hai nghĩa là có hai bên cùng giữ nó, và ta không thể biết bên
    nào là chủ thật — nên giết cả phiên và bắt đăng nhập lại (khuyến nghị của
    OAuth 2.1 cho refresh token rotation). Trước đây request chỉ bị từ chối, kẻ
    trộm cookie cứ thế xoay vòng tiếp còn chủ tài khoản không hề hay biết.

    Chữ ký BẮT BUỘC phải hợp lệ: nếu chấp nhận token không xác thực thì ai cũng
    bịa được ``sid`` để thu hồi phiên người khác, biến chính lớp bảo vệ này
    thành công cụ tấn công.
    """
    try:
        payload = token_backend.decode(raw_refresh, verify=True)
    except TokenBackendError:
        return False

    sid = payload.get(SID_CLAIM)
    if not sid or _was_recently_retired(payload.get(api_settings.JTI_CLAIM)):
        return False

    with transaction.atomic():
        session = (
            AuthSession.objects.select_for_update()
            .filter(
                id=sid,
                user_id=payload.get(api_settings.USER_ID_CLAIM),
                auth_revision=payload.get(AUTH_REVISION_CLAIM, 1),
                revoked_at__isnull=True,
            )
            .first()
        )
        if session is None:
            return False
        revoke_session(session)
    emit_security_event(
        'refresh_reuse',
        user=session.user,
        metadata={
            'session_id': str(session.id),
            'session_ip': session.ip_address,
            'session_device': session.device_label,
        },
    )
    return True


def revoke_session_by_refresh_jti(jti):
    """Đánh dấu phiên trùng jti là đã thu hồi (dùng từ endpoint logout đơn lẻ)."""
    session = AuthSession.objects.filter(refresh_jti=jti, revoked_at__isnull=True).first()
    if session:
        session.revoked_at = timezone.now()
        session.save(update_fields=['revoked_at'])


def mark_all_revoked(user):
    """Đánh dấu mọi phiên còn sống của user là revoked (đi cùng blacklist toàn bộ)."""
    AuthSession.objects.filter(user=user, revoked_at__isnull=True).update(revoked_at=timezone.now())


def active_sessions(user):
    return AuthSession.objects.filter(
        user=user,
        revoked_at__isnull=True,
        expires_at__gt=timezone.now(),
    )


def revoke_own_session(user, session_id):
    """Đăng xuất một thiết bị của chính tài khoản; phiên lạ hoặc đã hết hạn -> 404."""
    session = active_sessions(user).filter(id=session_id).first()
    if session is None:
        raise NotFound(_('Không tìm thấy phiên đăng nhập.'))
    revoke_session(session)
    record_admin_self_action(user, 'self_session_revoke', {'device_label': session.device_label})
    return session


def revoke_other_sessions(user, current_sid):
    """Đăng xuất mọi thiết bị khác, giữ phiên ``current_sid``; trả số phiên đã thu hồi."""
    sessions = active_sessions(user)
    if current_sid:
        sessions = sessions.exclude(id=current_sid)
    revoked = 0
    for session in sessions:
        revoke_session(session)
        revoked += 1
    record_admin_self_action(user, 'self_session_revoke_others', {'revoked': revoked})
    return revoked
