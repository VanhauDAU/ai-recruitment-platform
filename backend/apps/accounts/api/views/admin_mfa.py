"""Xác thực hai bước TOTP của cổng quản trị (ADR-0037)."""

from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.api.permissions import AdminPortalPermission
from common.api.throttling import ClientIPScopedRateThrottle, with_account_write_cap

from ...models import User
from ...services import admin_mfa, cf_access
from ...services.refresh_cookies import set_refresh_cookie
from ...services.tokens import issue_tokens
from ..serializers.admin_mfa import (
    AdminMfaBackupCodesSerializer,
    AdminMfaCodeSerializer,
    AdminMfaReauthResultSerializer,
    AdminMfaResetSerializer,
    AdminMfaSetupSerializer,
    AdminMfaStatusSerializer,
    AdminMfaTokenSerializer,
    AdminMfaVerifyResultSerializer,
    AdminMfaVerifySerializer,
)


def _valid(serializer_class, request):
    serializer = serializer_class(data=request.data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


class _CodeThrottled(APIView):
    throttle_classes = with_account_write_cap(ClientIPScopedRateThrottle)
    throttle_scope = 'mfa_verify'


class AdminMfaSetupView(_CodeThrottled):
    permission_classes = [permissions.AllowAny]

    @extend_schema(
        summary='Tạo khóa TOTP để admin quét QR (bước đăng nhập, chưa có thiết bị)',
        request=AdminMfaTokenSerializer,
        responses=AdminMfaSetupSerializer,
        tags=['auth'],
    )
    def post(self, request):
        cf_access.require_access(request)
        data = _valid(AdminMfaTokenSerializer, request)
        return Response(admin_mfa.start_enrollment(data['mfa_token'], request))


class AdminMfaVerifyView(_CodeThrottled):
    permission_classes = [permissions.AllowAny]

    @extend_schema(
        summary='Nhập mã TOTP (hoặc mã dự phòng) để hoàn tất đăng nhập quản trị',
        request=AdminMfaVerifySerializer,
        responses=AdminMfaVerifyResultSerializer,
        tags=['auth'],
    )
    def post(self, request):
        cf_access.require_access(request)
        data = _valid(AdminMfaVerifySerializer, request)
        user, backup_codes = admin_mfa.verify_challenge(data['mfa_token'], data['code'], request)
        tokens = issue_tokens(user, request, auth_method='mfa')
        response = Response({'access': tokens['access'], 'backup_codes': backup_codes})
        return set_refresh_cookie(response, tokens['refresh'], user=user)


class AdminMfaStatusView(APIView):
    permission_classes = [AdminPortalPermission]

    @extend_schema(
        summary='Trạng thái xác thực hai bước của tôi',
        responses=AdminMfaStatusSerializer,
        tags=['auth'],
    )
    def get(self, request):
        return Response(admin_mfa.mfa_status(request.user))


class AdminMfaBackupCodesView(_CodeThrottled):
    permission_classes = [AdminPortalPermission]

    @extend_schema(
        summary='Tạo lại mã dự phòng (cần mã TOTP hiện tại)',
        request=AdminMfaCodeSerializer,
        responses=AdminMfaBackupCodesSerializer,
        tags=['auth'],
    )
    def post(self, request):
        code = _valid(AdminMfaCodeSerializer, request)['code']
        return Response(
            {'backup_codes': admin_mfa.regenerate_backup_codes(request.user, code, request)}
        )


class AdminMfaReauthView(_CodeThrottled):
    permission_classes = [AdminPortalPermission]

    @extend_schema(
        summary='Xác thực lại bằng mã TOTP trước thao tác nhạy cảm',
        request=AdminMfaCodeSerializer,
        responses=AdminMfaReauthResultSerializer,
        tags=['auth'],
    )
    def post(self, request):
        code = _valid(AdminMfaCodeSerializer, request)['code']
        return Response(
            {'reauthenticated_at': admin_mfa.reauthenticate(request.user, code, request)}
        )


class AdminAccountMfaResetView(APIView):
    """Superuser đặt lại TOTP cho một admin (mất điện thoại): xóa thiết bị + thu hồi phiên."""

    permission_classes = [AdminPortalPermission]
    require_superuser = True

    @extend_schema(
        summary='Đặt lại xác thực hai bước của một quản trị viên',
        request=AdminMfaResetSerializer,
        responses=AdminMfaStatusSerializer,
        tags=['admin-accounts'],
    )
    def post(self, request, public_id):
        admin_mfa.require_recent_reauth(request)
        reason = _valid(AdminMfaResetSerializer, request)['reason']
        user = get_object_or_404(User, public_id=public_id, role=User.Role.ADMIN)
        admin_mfa.reset_admin_mfa(actor=request.user, user=user, reason=reason)
        return Response(admin_mfa.mfa_status(user))
