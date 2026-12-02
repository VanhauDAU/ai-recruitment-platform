from drf_spectacular.utils import extend_schema, extend_schema_view, inline_serializer
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.api.permissions import AdminPortalPermission
from apps.accounts.selectors import admin_session_summary, admin_sessions_queryset
from apps.accounts.services import require_recent_reauth, revoke_portal_sessions, revoke_sessions
from common.api.throttling import with_default_throttles

from ..serializers import (
    AdminPortalRevokeSerializer,
    AdminSessionQuerySerializer,
    AdminSessionRevokeSerializer,
    AdminSessionSerializer,
    AdminSessionSummarySerializer,
)

_REVOKED = inline_serializer('AdminSessionRevokeResult', {'revoked': serializers.IntegerField()})
_PORTAL_REVOKED = inline_serializer(
    'AdminPortalRevokeResult',
    {
        'portal': serializers.CharField(),
        'reason': serializers.CharField(),
        'accounts': serializers.IntegerField(),
        'sessions': serializers.IntegerField(),
    },
)


@extend_schema_view(
    list=extend_schema(
        summary='Phiên đang hoạt động toàn hệ thống', parameters=[AdminSessionQuerySerializer]
    ),
    summary=extend_schema(
        summary='Số phiên đang hoạt động theo cổng', responses=AdminSessionSummarySerializer
    ),
    revoke=extend_schema(
        summary='Thu hồi các phiên được chọn hoặc mọi phiên từ một IP',
        request=AdminSessionRevokeSerializer,
        responses=_REVOKED,
    ),
    revoke_portal=extend_schema(
        summary='Đăng xuất mọi tài khoản của một cổng (kill switch)',
        request=AdminPortalRevokeSerializer,
        responses=_PORTAL_REVOKED,
    ),
)
class AdminSessionViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = [AdminPortalPermission]
    require_superuser = True
    serializer_class = AdminSessionSerializer
    throttle_classes = with_default_throttles()

    def get_queryset(self):
        query = AdminSessionQuerySerializer(data=self.request.query_params)
        query.is_valid(raise_exception=True)
        return admin_sessions_queryset(**query.validated_data)

    @action(detail=False, methods=['get'])
    def summary(self, request):
        return Response(AdminSessionSummarySerializer(admin_session_summary()).data)

    @action(detail=False, methods=['post'])
    def revoke(self, request):
        serializer = AdminSessionRevokeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data.get('ip'):
            require_recent_reauth(request)
        count = revoke_sessions(actor=request.user, **serializer.validated_data)
        return Response({'revoked': count})

    @action(detail=False, methods=['post'], url_path='revoke-portal')
    def revoke_portal(self, request):
        require_recent_reauth(request)
        serializer = AdminPortalRevokeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(revoke_portal_sessions(actor=request.user, **serializer.validated_data))
