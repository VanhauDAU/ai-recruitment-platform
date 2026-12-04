from drf_spectacular.utils import OpenApiTypes, extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.api.permissions import AdminPortalPermission

from ...selectors import email_delivery_overview


class AdminEmailDeliveryOverviewView(APIView):
    """Ngân sách email 24 giờ qua, chuỗi 7 ngày theo trạng thái/loại và lỗi gần nhất."""

    permission_classes = [AdminPortalPermission]
    require_superuser = True

    @extend_schema(
        summary='Admin: tổng quan gửi email và ngân sách hạn mức',
        responses={200: OpenApiTypes.OBJECT},
        tags=['site'],
    )
    def get(self, request):
        return Response(email_delivery_overview())
