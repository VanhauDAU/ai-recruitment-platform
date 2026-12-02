from django.http import Http404
from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiResponse,
    extend_schema,
    inline_serializer,
)
from rest_framework import generics, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.api.permissions import IsCandidate

from ...selectors import (
    SCOPE_CONNECT,
    candidate_notification_queryset,
    candidate_unread_notification_count,
)
from ...services import mark_all_candidate_notifications_read, mark_candidate_notification_read
from ..serializers import CandidateNotificationSerializer

SCOPE_PARAMETER = OpenApiParameter(
    'scope',
    str,
    enum=[SCOPE_CONNECT],
    required=False,
    description='`connect`: chỉ thông báo của ProCV Connect (lịch phỏng vấn).',
)


def _scope(request):
    return SCOPE_CONNECT if request.query_params.get('scope') == SCOPE_CONNECT else None


@extend_schema(
    tags=['candidate'], summary='Thông báo của tôi (mới nhất trước)', parameters=[SCOPE_PARAMETER]
)
class CandidateNotificationListView(generics.ListAPIView):
    permission_classes = [IsCandidate]
    serializer_class = CandidateNotificationSerializer

    def get_queryset(self):
        return candidate_notification_queryset(self.request.user, _scope(self.request))


@extend_schema(
    tags=['candidate'],
    summary='Số thông báo chưa đọc',
    parameters=[SCOPE_PARAMETER],
    responses={
        200: inline_serializer('CandidateUnreadCount', {'count': serializers.IntegerField()})
    },
)
class CandidateNotificationUnreadCountView(APIView):
    permission_classes = [IsCandidate]

    def get(self, request):
        return Response(
            {'count': candidate_unread_notification_count(request.user, _scope(request))}
        )


@extend_schema(
    tags=['candidate'],
    summary='Đánh dấu một thông báo đã đọc',
    request=None,
    responses={
        200: CandidateNotificationSerializer,
        404: OpenApiResponse(description='Không tìm thấy'),
    },
)
class CandidateNotificationReadView(APIView):
    permission_classes = [IsCandidate]

    def post(self, request, public_id):
        notification = mark_candidate_notification_read(request.user, public_id)
        if notification is None:
            raise Http404
        return Response(CandidateNotificationSerializer(notification).data)


@extend_schema(
    tags=['candidate'],
    summary='Đánh dấu tất cả thông báo đã đọc',
    parameters=[SCOPE_PARAMETER],
    request=None,
    responses={200: inline_serializer('CandidateReadAll', {'updated': serializers.IntegerField()})},
)
class CandidateNotificationReadAllView(APIView):
    permission_classes = [IsCandidate]

    def post(self, request):
        return Response(
            {'updated': mark_all_candidate_notifications_read(request.user, _scope(request))}
        )
