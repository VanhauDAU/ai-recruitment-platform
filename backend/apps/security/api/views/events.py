from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import mixins, viewsets

from apps.accounts.api.permissions import AdminPortalPermission

from ...selectors import security_events_queryset
from ..serializers import SecurityEventQuerySerializer, SecurityEventSerializer


@extend_schema_view(
    list=extend_schema(
        summary='Sự kiện bảo mật toàn hệ thống',
        parameters=[SecurityEventQuerySerializer],
        tags=['security'],
    )
)
class AdminSecurityEventViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Đăng nhập, đăng xuất, throttle, từ chối quyền… — chỉ superuser."""

    permission_classes = [AdminPortalPermission]
    require_superuser = True
    serializer_class = SecurityEventSerializer

    def get_queryset(self):
        query = SecurityEventQuerySerializer(data=self.request.query_params)
        query.is_valid(raise_exception=True)
        return security_events_queryset(**query.filters())
