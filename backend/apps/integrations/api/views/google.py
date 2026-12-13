import logging
from urllib.parse import urlencode

from django.http import HttpResponseRedirect
from django.views import View
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.api.permissions import IsEmployer
from common.api.throttling import WriteScopedRateThrottle, with_default_throttles
from common.portal_paths import employer_app_url

from ...selectors import google_connection_for
from ...services import (
    GoogleConnectError,
    complete_connection,
    create_meet_link,
    disconnect,
    google_integration_available,
    start_connection,
)
from ..serializers import GoogleConnectionStatusSerializer, GoogleMeetLinkSerializer

logger = logging.getLogger(__name__)


def integrations_url(result):
    return f'{employer_app_url("/cai-dat/tich-hop")}?{urlencode({"google": result})}'


@extend_schema(tags=['integrations'])
class GoogleConnectionView(APIView):
    permission_classes = [IsEmployer]

    @extend_schema(
        summary='Trạng thái kết nối Google (tạo link Google Meet)',
        responses=GoogleConnectionStatusSerializer,
    )
    def get(self, request):
        connection = google_connection_for(request.user)
        data = {
            'available': google_integration_available(),
            'connected': connection is not None,
            'status': connection.status if connection else None,
            'email': connection.google_email if connection else '',
            'connected_at': connection.connected_at if connection else None,
        }
        return Response(GoogleConnectionStatusSerializer(data).data)

    @extend_schema(summary='Ngắt kết nối Google và thu hồi quyền', responses={204: None})
    def delete(self, request):
        disconnect(request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(
    tags=['integrations'],
    summary='Bắt đầu kết nối Google (trả URL màn hình đồng ý của Google)',
    request=None,
    responses=inline_serializer('GoogleConnectStart', {'url': serializers.URLField()}),
)
class GoogleConnectStartView(APIView):
    permission_classes = [IsEmployer]

    def post(self, request):
        return Response({'url': start_connection(request.user)})


class GoogleCallbackView(View):
    """Google chuyển trình duyệt về đây; ``state`` đã ký xác định nhà tuyển dụng."""

    def get(self, request):
        code, state = request.GET.get('code'), request.GET.get('state', '')
        if not code:
            return HttpResponseRedirect(integrations_url('denied'))
        try:
            complete_connection(code=code, state=state)
        except GoogleConnectError as error:
            logger.info('google_connect_failed', extra={'code': error.code})
            return HttpResponseRedirect(integrations_url(error.code))
        return HttpResponseRedirect(integrations_url('connected'))


@extend_schema(
    tags=['integrations'],
    summary='Tạo một phòng Google Meet mới bằng tài khoản Google đã kết nối',
    request=None,
    responses={201: GoogleMeetLinkSerializer},
)
class GoogleMeetLinkView(APIView):
    permission_classes = [IsEmployer]
    throttle_classes = with_default_throttles(WriteScopedRateThrottle)
    throttle_scope = 'google_meet_link'

    def post(self, request):
        data = {'meeting_url': create_meet_link(request.user)}
        return Response(GoogleMeetLinkSerializer(data).data, status=status.HTTP_201_CREATED)
