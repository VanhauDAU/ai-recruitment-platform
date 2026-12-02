import csv
import json

from django.http import StreamingHttpResponse
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.throttling import ScopedRateThrottle

from apps.accounts.api.permissions import AdminPortalPermission, require_superuser
from common.files.csv_cells import safe_csv_cell

from ...selectors import audit_logs_queryset
from ...services import record_admin_action, require_recent_reauth
from ..serializers.admin_audit import AdminAuditLogQuerySerializer, AdminAuditLogSerializer

EXPORT_ROW_LIMIT = 50_000
_EXPORT_COLUMNS = [
    'created_at',
    'action',
    'source',
    'actor_identifier',
    'target_type',
    'target_public_id',
    'ip',
    'user_agent',
    'payload',
    'public_id',
    'row_hash',
]


class _Echo:
    def write(self, value):
        return value


@extend_schema_view(
    list=extend_schema(
        summary='Nhật ký hoạt động quản trị',
        parameters=[AdminAuditLogQuerySerializer],
    ),
    export=extend_schema(
        summary='Xuất nhật ký hoạt động quản trị ra CSV (superuser)',
        parameters=[AdminAuditLogQuerySerializer],
        responses={(200, 'text/csv'): OpenApiTypes.BINARY},
    ),
)
class AdminAuditLogViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Nhật ký thao tác quản trị.

    Mặc định chỉ trả log của chính người gọi nên mọi quản trị viên đều xem được.
    ``?scope=all`` mở rộng ra toàn hệ thống và chỉ dành cho superuser. Xuất CSV
    chỉ dành cho superuser và chính lượt xuất cũng được ghi nhật ký.
    """

    permission_classes = [AdminPortalPermission]
    require_superuser = {'actions': {'export'}}
    serializer_class = AdminAuditLogSerializer

    def get_throttles(self):
        if self.action == 'export':
            self.throttle_scope = 'audit_log_export'
            return [*super().get_throttles(), ScopedRateThrottle()]
        return super().get_throttles()

    def _query(self):
        query = AdminAuditLogQuerySerializer(data=self.request.query_params)
        query.is_valid(raise_exception=True)
        return query

    def get_queryset(self):
        query = self._query()
        scope_is_all = query.validated_data.get('scope') == 'all'
        if scope_is_all:
            require_superuser(self.request.user)
        return audit_logs_queryset(
            actor=None if scope_is_all else self.request.user, **query.filters()
        )

    @action(detail=False, methods=['get'])
    def export(self, request):
        require_recent_reauth(request)
        query = self._query()
        queryset = self.get_queryset()[:EXPORT_ROW_LIMIT]
        record_admin_action(
            actor=request.user,
            action='audit_log_export',
            target_type='audit_log',
            target_public_id='',
            payload={
                'scope': query.validated_data.get('scope') or 'self',
                'filters': {key: value for key, value in request.query_params.items()},
            },
        )
        writer = csv.writer(_Echo())

        def rows():
            yield '﻿'
            yield writer.writerow(_EXPORT_COLUMNS)
            for log in queryset.iterator(chunk_size=500):
                # Ô do người dùng/payload sinh ra đều qua safe_csv_cell (chặn công thức).
                yield writer.writerow(  # nosemgrep: python.django.security.injection.csv-writer-injection.csv-writer-injection
                    [
                        log.created_at.isoformat(),
                        safe_csv_cell(log.action),
                        log.source,
                        safe_csv_cell(log.actor_identifier),
                        safe_csv_cell(log.target_type),
                        safe_csv_cell(log.target_public_id),
                        log.ip or '',
                        safe_csv_cell(log.user_agent),
                        safe_csv_cell(json.dumps(log.payload, ensure_ascii=False)),
                        log.public_id,
                        log.row_hash,
                    ]
                )

        filename = f'nhat-ky-quan-tri-{timezone.localdate():%Y%m%d}.csv'
        response = StreamingHttpResponse(rows(), content_type='text/csv; charset=utf-8')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response
