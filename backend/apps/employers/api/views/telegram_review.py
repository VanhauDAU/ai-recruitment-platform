"""Webhook Telegram: admin bấm Xác minh/Từ chối trên yêu cầu xác minh SĐT NTD (ADR-0040)."""

import hmac

from django.conf import settings
from drf_spectacular.utils import OpenApiTypes, extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from ...services import handle_telegram_update

SECRET_HEADER = 'HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN'


class TelegramPhoneReviewWebhookView(APIView):
    """Chỉ Telegram biết secret (đặt khi setWebhook); không dùng phiên đăng nhập."""

    authentication_classes = ()
    permission_classes = [AllowAny]

    @extend_schema(
        summary='Webhook Telegram cho nút duyệt xác minh số điện thoại NTD',
        request=OpenApiTypes.OBJECT,
        responses={200: None, 403: None, 404: None},
        tags=['integrations'],
    )
    def post(self, request):
        secret = settings.TELEGRAM_WEBHOOK_SECRET
        if not secret:
            return Response(status=status.HTTP_404_NOT_FOUND)
        received = request.META.get(SECRET_HEADER, '')
        if not hmac.compare_digest(received.encode(), secret.encode()):
            return Response(status=status.HTTP_403_FORBIDDEN)
        handle_telegram_update(request.data)
        # Luôn 200 cho update hợp lệ để Telegram không gửi lại.
        return Response(status=status.HTTP_200_OK)
