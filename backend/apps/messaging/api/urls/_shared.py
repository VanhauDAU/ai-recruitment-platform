"""Route dùng chung của hai cổng; mỗi cổng gắn vai và quyền riêng."""

from django.urls import path

from ..views.conversations import (
    ConversationBlockView,
    ConversationClearView,
    ConversationDetailView,
    ConversationListCreateView,
    ConversationMediaListView,
    ConversationMessageFileView,
    ConversationMessageListCreateView,
    ConversationMessagePinView,
    ConversationMessageReactionView,
    ConversationMessageRecallView,
    ConversationPresenceView,
    ConversationReadView,
    ConversationUnreadCountView,
)
from ..views.labels import (
    ConversationLabelDetailView,
    ConversationLabelListCreateView,
    ConversationLabelsView,
)


def conversation_routes(portal, role, permission):
    def view(view_class):
        return view_class.as_view(role=role, permission_classes=[permission])

    return [
        path(
            'conversations/',
            view(ConversationListCreateView),
            name=f'{portal}-conversation-list',
        ),
        path(
            'conversations/unread-count/',
            view(ConversationUnreadCountView),
            name=f'{portal}-conversation-unread-count',
        ),
        path(
            'conversations/labels/',
            view(ConversationLabelListCreateView),
            name=f'{portal}-conversation-label-list',
        ),
        path(
            'conversations/labels/<str:label_id>/',
            view(ConversationLabelDetailView),
            name=f'{portal}-conversation-label-detail',
        ),
        path(
            'conversations/<str:public_id>/labels/',
            view(ConversationLabelsView),
            name=f'{portal}-conversation-labels',
        ),
        path(
            'conversations/presence/',
            view(ConversationPresenceView),
            name=f'{portal}-conversation-presence',
        ),
        path(
            'conversations/<str:public_id>/',
            view(ConversationDetailView),
            name=f'{portal}-conversation-detail',
        ),
        path(
            'conversations/<str:public_id>/messages/',
            view(ConversationMessageListCreateView),
            name=f'{portal}-conversation-messages',
        ),
        path(
            'conversations/<str:public_id>/read/',
            view(ConversationReadView),
            name=f'{portal}-conversation-read',
        ),
        path(
            'conversations/<str:public_id>/clear/',
            view(ConversationClearView),
            name=f'{portal}-conversation-clear',
        ),
        path(
            'conversations/<str:public_id>/block/',
            view(ConversationBlockView),
            name=f'{portal}-conversation-block',
        ),
        path(
            'conversations/<str:public_id>/messages/<str:message_id>/file/',
            view(ConversationMessageFileView),
            name=f'{portal}-conversation-message-file',
        ),
        path(
            'conversations/<str:public_id>/messages/<str:message_id>/reaction/',
            view(ConversationMessageReactionView),
            name=f'{portal}-conversation-message-reaction',
        ),
        path(
            'conversations/<str:public_id>/messages/<str:message_id>/recall/',
            view(ConversationMessageRecallView),
            name=f'{portal}-conversation-message-recall',
        ),
        path(
            'conversations/<str:public_id>/messages/<str:message_id>/pin/',
            view(ConversationMessagePinView),
            name=f'{portal}-conversation-message-pin',
        ),
        path(
            'conversations/<str:public_id>/media/',
            view(ConversationMediaListView),
            name=f'{portal}-conversation-media',
        ),
    ]
