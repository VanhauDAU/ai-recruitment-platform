from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.api.permissions import AdminPortalPermission

from ..permission_matrix import admin_permission_matrix

_ROW = inline_serializer(
    'AdminPermissionMatrixRow',
    {
        'path': serializers.CharField(),
        'method': serializers.CharField(),
        'action': serializers.CharField(),
        'view': serializers.CharField(),
        'description': serializers.CharField(),
        'write': serializers.BooleanField(),
        'superuser_only': serializers.BooleanField(),
    },
    many=True,
)


class AdminPermissionMatrixView(APIView):
    """Ai làm được gì trong API quản trị: admin thường hay chỉ superuser (đọc từ code)."""

    permission_classes = [AdminPortalPermission]
    require_superuser = True

    @extend_schema(summary='Ma trận quyền API quản trị', responses=_ROW, tags=['security'])
    def get(self, request):
        return Response(admin_permission_matrix())
