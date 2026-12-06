"""ProCV Connect qua REST, dùng chung cho hai cổng; ``role`` gắn khi khai URL."""

from django.http import FileResponse, Http404, HttpResponseNotModified
from drf_spectacular.openapi import AutoSchema
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.employers.services import ensure_recruiter_candidate_data_access
from apps.realtime.services import presence_for_users, touch_presence
from common.api.pagination import StandardPagination
from common.api.params import parse_bool
from common.api.throttling import WriteScopedRateThrottle, with_account_write_cap

from ...domain import Role
from ...models import Message
from ...selectors import (
    conversation_for,
    conversation_media_page,
    conversations_by_ids,
    conversations_for,
    current_applications,
    message_for,
    messages_page,
    pinned_messages_for,
    unread_conversation_count,
)
from ...services import (
    candidate_limit_remaining,
    clear_conversation,
    counterpart_presence,
    counterpart_user_id,
    lock_reason,
    mark_read,
    open_message_file,
    pin_message,
    present_conversation,
    present_media_items,
    present_message,
    react_to_message,
    recall_message,
    send_attachment,
    send_message,
    set_conversation_block,
    start_candidate_conversation,
    start_recruiter_conversation,
)
from ..serializers import (
    BlockSerializer,
    ConversationQuerySerializer,
    MediaQuerySerializer,
    MessagesQuerySerializer,
    PinMessageSerializer,
    PresenceQuerySerializer,
    ReactionSerializer,
    ReadSerializer,
    SendFileSerializer,
    SendMessageSerializer,
    StartCandidateConversationSerializer,
    StartRecruiterConversationSerializer,
)

PAGE_SIZE = 20


class PortalView(APIView):
    role = None

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if self.role == Role.RECRUITER:
            ensure_recruiter_candidate_data_access(request.user)


def present_conversations(rows, role, *, detail=False):
    rows = list(rows)
    applications = current_applications(rows)
    target_ids = [counterpart_user_id(row, role) for row in rows]
    presence_map = presence_for_users(target_ids)
    results = []
    for conversation in rows:
        application = applications.get((conversation.job_id, conversation.candidate_id))
        visible = (
            application.candidate_visible_status(application.status_history.all())
            if application is not None
            else None
        )
        results.append(
            present_conversation(
                conversation,
                role,
                application=application,
                visible_status=visible,
                lock=lock_reason(
                    conversation,
                    role,
                    application=application,
                    blocked=getattr(conversation, 'is_blocked', None),
                    status=visible,
                ),
                limit_remaining=candidate_limit_remaining(conversation, role) if detail else None,
                pinned_messages=pinned_messages_for(conversation, role) if detail else None,
                presence_map=presence_map,
            )
        )
    return results


def get_conversation(request, role, public_id):
    conversation = conversation_for(request.user, role, public_id)
    if conversation is None:
        raise Http404
    return conversation


class _ListSchema(AutoSchema):
    """GET danh sách đặt tên ``*_list`` để không trùng thao tác xem một hội thoại."""

    def _is_list_view(self, serializer=None):
        return self.method == 'GET'


@extend_schema(tags=['messaging'])
class ConversationListCreateView(PortalView):
    schema = _ListSchema()
    throttle_classes = with_account_write_cap(WriteScopedRateThrottle)
    throttle_scope = 'chat_conversation_start'

    @extend_schema(
        summary='Danh sách hội thoại ProCV Connect, mới nhất trước',
        parameters=[ConversationQuerySerializer],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        query = ConversationQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        paginator = StandardPagination()
        paginator.page_size = PAGE_SIZE
        rows = paginator.paginate_queryset(
            conversations_for(
                request.user,
                self.role,
                query=query.validated_data.get('q', ''),
                unread=query.validated_data['unread'],
                label=query.validated_data.get('label', ''),
            ),
            request,
            view=self,
        )
        return paginator.get_paginated_response(present_conversations(rows, self.role))

    @extend_schema(
        summary='Mở (hoặc lấy lại) hội thoại về một tin tuyển dụng',
        request=OpenApiTypes.OBJECT,
        responses={200: OpenApiTypes.OBJECT, 201: OpenApiTypes.OBJECT},
    )
    def post(self, request):
        if self.role == Role.CANDIDATE:
            serializer = StartCandidateConversationSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            conversation, created = start_candidate_conversation(
                request.user, serializer.validated_data['job']
            )
        else:
            serializer = StartRecruiterConversationSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            conversation, created = start_recruiter_conversation(
                request.user,
                application_public_id=serializer.validated_data.get('application', ''),
                invitation_public_id=serializer.validated_data.get('invitation', ''),
            )
        conversation = get_conversation(request, self.role, conversation.public_id)
        return Response(
            present_conversations([conversation], self.role, detail=True)[0],
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


@extend_schema(
    tags=['messaging'],
    summary='Số hội thoại có tin chưa đọc (badge)',
    responses={200: OpenApiTypes.OBJECT},
)
class ConversationUnreadCountView(PortalView):
    def get(self, request):
        return Response({'count': unread_conversation_count(request.user, self.role)})


@extend_schema(
    tags=['messaging'],
    summary='Trạng thái hoạt động (online / last_active_at) của đối phương cho các hội thoại đang mở',
    parameters=[PresenceQuerySerializer],
    responses={200: OpenApiTypes.OBJECT},
)
class ConversationPresenceView(PortalView):
    def get(self, request):
        query = PresenceQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        rows = conversations_by_ids(request.user, self.role, query.validated_data['ids'])
        presence_map = presence_for_users([counterpart_user_id(row, self.role) for row in rows])
        return Response(
            {row.public_id: counterpart_presence(row, self.role, presence_map) for row in rows}
        )


@extend_schema(
    tags=['messaging'],
    summary='Một hội thoại: ngữ cảnh tin, hồ sơ, quyền gửi',
    responses={200: OpenApiTypes.OBJECT},
)
class ConversationDetailView(PortalView):
    def get(self, request, public_id):
        conversation = get_conversation(request, self.role, public_id)
        return Response(present_conversations([conversation], self.role, detail=True)[0])


@extend_schema(tags=['messaging'])
class ConversationMessageListCreateView(PortalView):
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    throttle_classes = with_account_write_cap(WriteScopedRateThrottle)
    throttle_scope = 'chat_message_send'

    @extend_schema(
        summary='Tin nhắn theo seq: trang cũ hơn (before) hoặc bù tin (after)',
        parameters=[MessagesQuerySerializer],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request, public_id):
        conversation = get_conversation(request, self.role, public_id)
        query = MessagesQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        rows, has_more = messages_page(
            conversation,
            role=self.role,
            before=query.validated_data.get('before'),
            after=query.validated_data.get('after'),
            limit=query.validated_data['limit'],
        )
        return Response(
            {'results': [present_message(row, self.role) for row in rows], 'has_more': has_more}
        )

    @extend_schema(
        summary='Gửi tin: chữ/emoji, thẻ tin (NTD), CV (ứng viên) hoặc tệp (multipart)',
        request={
            'application/json': SendMessageSerializer,
            'multipart/form-data': SendFileSerializer,
        },
        responses={200: OpenApiTypes.OBJECT, 201: OpenApiTypes.OBJECT},
    )
    def post(self, request, public_id):
        if 'file' in request.FILES:
            serializer = SendFileSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            message, created = send_attachment(
                request.user,
                self.role,
                public_id,
                client_id=serializer.validated_data.get('client_id'),
                upload=serializer.validated_data['file'],
                reply_to=serializer.validated_data.get('reply_to', ''),
            )
        else:
            serializer = SendMessageSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            data = serializer.validated_data
            message, created = send_message(
                request.user,
                self.role,
                public_id,
                client_id=data.get('client_id'),
                kind=data['kind'],
                body=data.get('body', ''),
                job=data.get('job', ''),
                cv=data.get('cv', ''),
                reply_to=data.get('reply_to', ''),
            )
        touch_presence(request.user.pk)
        return Response(
            present_message(message, self.role),
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


@extend_schema(
    tags=['messaging'],
    summary='Đánh dấu đã đọc tới seq',
    request=ReadSerializer,
    responses={204: None},
)
class ConversationReadView(PortalView):
    def post(self, request, public_id):
        conversation = get_conversation(request, self.role, public_id)
        serializer = ReadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        mark_read(conversation, self.role, serializer.validated_data['seq'])
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(
    tags=['messaging'],
    summary='Thả hoặc gỡ cảm xúc của phía mình vào một tin (emoji rỗng là gỡ)',
    request=ReactionSerializer,
    responses={200: OpenApiTypes.OBJECT},
)
class ConversationMessageReactionView(PortalView):
    throttle_classes = with_account_write_cap(WriteScopedRateThrottle)
    throttle_scope = 'chat_reaction'

    def post(self, request, public_id, message_id):
        serializer = ReactionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        message = react_to_message(
            request.user, self.role, public_id, message_id, serializer.validated_data['emoji']
        )
        return Response(present_message(message, self.role))


@extend_schema(
    tags=['messaging'],
    summary='Thu hồi tin mình gửi với cả hai phía (trong 60 giây sau khi gửi)',
    request=None,
    responses={200: OpenApiTypes.OBJECT},
)
class ConversationMessageRecallView(PortalView):
    throttle_classes = with_account_write_cap(WriteScopedRateThrottle)
    throttle_scope = 'chat_recall'

    def post(self, request, public_id, message_id):
        message = recall_message(request.user, self.role, public_id, message_id)
        return Response(present_message(message, self.role))


@extend_schema(
    tags=['messaging'],
    summary='Ghim hoặc bỏ ghim một tin nhắn trong cuộc trò chuyện',
    request=PinMessageSerializer,
    responses={200: OpenApiTypes.OBJECT},
)
class ConversationMessagePinView(PortalView):
    throttle_classes = with_account_write_cap(WriteScopedRateThrottle)
    throttle_scope = 'chat_pin'

    def post(self, request, public_id, message_id):
        serializer = PinMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        message = pin_message(
            request.user,
            self.role,
            public_id,
            message_id,
            pinned=serializer.validated_data['pinned'],
        )
        return Response(present_message(message, self.role))


@extend_schema(
    tags=['messaging'],
    summary='Ảnh, tệp hoặc đường link đã gửi trong cuộc trò chuyện',
    parameters=[MediaQuerySerializer],
    responses={200: OpenApiTypes.OBJECT},
)
class ConversationMediaListView(PortalView):
    def get(self, request, public_id):
        conversation = get_conversation(request, self.role, public_id)
        query = MediaQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        tab = query.validated_data['tab']
        rows, has_more = conversation_media_page(
            conversation,
            role=self.role,
            tab=tab,
            before=query.validated_data.get('before'),
            limit=query.validated_data['limit'],
        )
        next_before = rows[-1].seq if has_more and rows else None
        return Response(
            {
                'results': present_media_items(rows, self.role, tab),
                'has_more': has_more,
                'next_before': next_before,
            }
        )


@extend_schema(
    tags=['messaging'],
    summary='Tệp, ảnh hoặc CV dạng tệp của một tin; ?download=1 để tải về',
    responses={(200, 'application/octet-stream'): OpenApiTypes.BINARY},
)
class ConversationMessageFileView(PortalView):
    def get(self, request, public_id, message_id):
        conversation = get_conversation(request, self.role, public_id)
        message = message_for(conversation, message_id, self.role)
        if message is None or message.erased_at is not None or message.recalled_at is not None:
            raise Http404
        immutable_attachment = message.kind in (Message.Kind.IMAGE, Message.Kind.FILE)
        etag = f'"{message.public_id}"' if immutable_attachment else None
        if etag and request.META.get('HTTP_IF_NONE_MATCH') == etag:
            not_modified = HttpResponseNotModified()
            not_modified['ETag'] = etag
            not_modified['Cache-Control'] = 'private, no-store'
            return not_modified
        stream, content_type, filename = open_message_file(
            message, self.role, viewer=request.user, request=request
        )
        response = FileResponse(
            stream,
            as_attachment=parse_bool(request.query_params.get('download'), False),
            filename=filename,
            content_type=content_type,
        )
        if etag:
            response['ETag'] = etag
        response['Cache-Control'] = 'private, no-store'
        response['X-Content-Type-Options'] = 'nosniff'
        return response


@extend_schema(
    tags=['messaging'],
    summary='Xóa cuộc trò chuyện phía mình (bên kia giữ nguyên; tin mới hiện lại)',
    request=None,
    responses={204: None},
)
class ConversationClearView(PortalView):
    def post(self, request, public_id):
        clear_conversation(get_conversation(request, self.role, public_id), self.role)
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(
    tags=['messaging'],
    summary='Chặn hoặc gỡ chặn nhắn tin trong cuộc trò chuyện',
    request=BlockSerializer,
    responses={200: OpenApiTypes.OBJECT},
)
class ConversationBlockView(PortalView):
    def post(self, request, public_id):
        serializer = BlockSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        set_conversation_block(
            get_conversation(request, self.role, public_id),
            self.role,
            serializer.validated_data['blocked'],
        )
        conversation = get_conversation(request, self.role, public_id)
        return Response(present_conversations([conversation], self.role, detail=True)[0])
