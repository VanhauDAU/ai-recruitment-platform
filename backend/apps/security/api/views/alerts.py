from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.api.permissions import AdminPortalPermission
from apps.accounts.services import require_recent_reauth
from common.api.throttling import with_default_throttles

from ...models import IPRule, SecurityAlert
from ...selectors import ip_rules_queryset, security_alert_summary, security_alerts_queryset
from ...services import create_ip_rule, delete_ip_rule, escalate_to_incident, transition_alert
from ..serializers import (
    IPRuleCreateSerializer,
    IPRuleSerializer,
    SecurityAlertActionSerializer,
    SecurityAlertQuerySerializer,
    SecurityAlertSerializer,
    SecurityAlertSummarySerializer,
)


@extend_schema_view(
    list=extend_schema(summary='Cảnh báo bảo mật', parameters=[SecurityAlertQuerySerializer]),
    retrieve=extend_schema(summary='Chi tiết cảnh báo bảo mật'),
    summary=extend_schema(
        summary='Số cảnh báo theo trạng thái', responses=SecurityAlertSummarySerializer
    ),
    act=extend_schema(
        summary='Xử lý cảnh báo: tiếp nhận, đã xử lý, báo nhầm, mở lại, nâng thành sự cố',
        request=SecurityAlertActionSerializer,
        responses=SecurityAlertSerializer,
    ),
)
class AdminSecurityAlertViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    permission_classes = [AdminPortalPermission]
    require_superuser = True
    serializer_class = SecurityAlertSerializer
    throttle_classes = with_default_throttles()

    def get_queryset(self):
        if self.action != 'list':
            return SecurityAlert.objects.select_related('user', 'handled_by')
        query = SecurityAlertQuerySerializer(data=self.request.query_params)
        query.is_valid(raise_exception=True)
        return security_alerts_queryset(**query.validated_data)

    @action(detail=False, methods=['get'])
    def summary(self, request):
        return Response(SecurityAlertSummarySerializer(security_alert_summary()).data)

    @action(detail=True, methods=['post'], url_path='actions')
    def act(self, request, pk=None):
        serializer = SecurityAlertActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        alert = self.get_object()
        name = serializer.validated_data['action']
        note = serializer.validated_data.get('note', '')
        if name == 'escalate':
            alert = escalate_to_incident(actor=request.user, alert=alert, note=note)
        else:
            alert = transition_alert(actor=request.user, alert=alert, action=name, note=note)
        return Response(SecurityAlertSerializer(alert).data)


@extend_schema_view(
    list=extend_schema(summary='Quy tắc IP còn hiệu lực'),
    create=extend_schema(
        summary='Chặn IP/dải IP hoặc thêm dải được vào quản trị',
        request=IPRuleCreateSerializer,
        responses={201: IPRuleSerializer},
    ),
    destroy=extend_schema(summary='Gỡ quy tắc IP'),
)
class AdminIPRuleViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [AdminPortalPermission]
    require_superuser = True
    serializer_class = IPRuleSerializer
    pagination_class = None
    throttle_classes = with_default_throttles()

    def get_queryset(self):
        if self.action == 'list':
            return ip_rules_queryset(action=self.request.query_params.get('action') or None)
        return IPRule.objects.all()

    def create(self, request, *args, **kwargs):
        require_recent_reauth(request)
        serializer = IPRuleCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        rule = create_ip_rule(actor=request.user, **serializer.validated_data)
        return Response(IPRuleSerializer(rule).data, status=status.HTTP_201_CREATED)

    def perform_destroy(self, instance):
        require_recent_reauth(self.request)
        delete_ip_rule(actor=self.request.user, rule=instance)
