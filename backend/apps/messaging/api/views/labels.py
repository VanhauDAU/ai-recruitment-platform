"""Nhãn hội thoại riêng của người gọi (dùng chung hai cổng)."""

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response

from ...selectors import labels_for
from ...services import (
    create_label,
    owned_label,
    present_label,
    set_conversation_labels,
    update_label,
)
from ..serializers import ConversationLabelsSerializer, LabelSerializer
from .conversations import PortalView, get_conversation

LABEL_RESPONSE = {
    'type': 'object',
    'properties': {
        'public_id': {'type': 'string'},
        'name': {'type': 'string'},
        'color': {'type': 'string'},
    },
}


@extend_schema(tags=['messaging'])
class ConversationLabelListCreateView(PortalView):
    @extend_schema(
        summary='Nhãn hội thoại của tôi',
        responses={200: {'type': 'array', 'items': LABEL_RESPONSE}},
    )
    def get(self, request):
        return Response([present_label(label) for label in labels_for(request.user)])

    @extend_schema(
        summary='Tạo nhãn hội thoại',
        request=LabelSerializer,
        responses={201: LABEL_RESPONSE},
    )
    def post(self, request):
        serializer = LabelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        label = create_label(request.user, **serializer.validated_data)
        return Response(present_label(label), status=status.HTTP_201_CREATED)


@extend_schema(tags=['messaging'])
class ConversationLabelDetailView(PortalView):
    @extend_schema(
        summary='Đổi tên hoặc màu nhãn',
        request=LabelSerializer,
        responses={200: LABEL_RESPONSE},
    )
    def patch(self, request, label_id):
        label = owned_label(request.user, label_id)
        serializer = LabelSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        return Response(present_label(update_label(label, **serializer.validated_data)))

    @extend_schema(summary='Xóa nhãn (gỡ khỏi mọi hội thoại)', responses={204: None})
    def delete(self, request, label_id):
        owned_label(request.user, label_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(
    tags=['messaging'],
    summary='Đặt lại nhãn của tôi cho một hội thoại',
    request=ConversationLabelsSerializer,
    responses={200: {'type': 'array', 'items': LABEL_RESPONSE}},
)
class ConversationLabelsView(PortalView):
    def put(self, request, public_id):
        conversation = get_conversation(request, self.role, public_id)
        serializer = ConversationLabelsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        labels = set_conversation_labels(
            request.user, conversation, serializer.validated_data['labels']
        )
        return Response([present_label(label) for label in labels])
