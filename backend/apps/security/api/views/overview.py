from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import mixins, serializers, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.api.permissions import AdminPortalPermission

from ...selectors import pii_access_queryset, security_overview
from ..serializers import SecurityEventSerializer
from ..serializers.events import day_bounds


class AdminSecurityOverviewView(APIView):
    """KPI, xu hướng 14 ngày, cảnh báo mới nhất và checklist cấu hình bảo mật."""

    permission_classes = [AdminPortalPermission]
    require_superuser = True

    @extend_schema(summary='Tổng quan bảo mật', responses=OpenApiTypes.OBJECT, tags=['security'])
    def get(self, request):
        return Response(security_overview())


class PiiAccessQuerySerializer(serializers.Serializer):
    scope = serializers.ChoiceField(choices=['all'], required=False, allow_blank=True)
    actor = serializers.CharField(required=False, allow_blank=True, max_length=64)
    subject = serializers.CharField(required=False, allow_blank=True, max_length=64)
    resource = serializers.CharField(required=False, allow_blank=True, max_length=40)
    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)


@extend_schema_view(
    list=extend_schema(
        summary='Nhật ký truy cập dữ liệu cá nhân',
        parameters=[PiiAccessQuerySerializer],
        tags=['security'],
    )
)
class AdminPiiAccessViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Ai đã xem/xuất dữ liệu cá nhân của ai. Admin thường chỉ thấy lượt của mình;
    ``?scope=all`` (superuser) gồm cả nhà tuyển dụng tải/xuất CV."""

    permission_classes = [AdminPortalPermission]
    serializer_class = SecurityEventSerializer

    def get_queryset(self):
        query = PiiAccessQuerySerializer(data=self.request.query_params)
        query.is_valid(raise_exception=True)
        data = query.validated_data
        scope_all = data.get('scope') == 'all' and self.request.user.is_superuser
        return pii_access_queryset(
            actor=None if scope_all else self.request.user,
            actor_public_id=data.get('actor') if scope_all else None,
            subject=data.get('subject'),
            resource=data.get('resource'),
            **day_bounds(data),
        )
