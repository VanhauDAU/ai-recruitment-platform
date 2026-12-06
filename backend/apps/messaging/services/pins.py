"""Ghim và bỏ ghim tin nhắn trong hội thoại."""

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, ValidationError

from ..domain import MAX_PINNED_MESSAGES
from ..models import Message
from .messages import ensure_can_send, lock_conversation
from .realtime import push_conversation_changed, push_message


@transaction.atomic
def pin_message(user, role, public_id, message_id, *, pinned=True):
    """Ghim hoặc bỏ ghim một tin nhắn trong hội thoại; trả tin đã cập nhật."""
    conversation = lock_conversation(user, role, public_id)
    message = (
        Message.objects.select_related('interview__application', 'cv_version', 'reply_to')
        .filter(
            conversation=conversation,
            public_id=message_id,
            seq__gt=conversation.cleared_seq(role),
            erased_at__isnull=True,
            recalled_at__isnull=True,
        )
        .exclude(kind=Message.Kind.SYSTEM)
        .first()
    )
    if message is None:
        raise NotFound
    ensure_can_send(conversation, role, limit=False)
    if pinned:
        if message.pinned_at is not None:
            return message
        current_count = conversation.messages.filter(
            pinned_at__isnull=False, erased_at__isnull=True, recalled_at__isnull=True
        ).count()
        if current_count >= MAX_PINNED_MESSAGES:
            raise ValidationError(
                {
                    'pinned': _('Chỉ ghim tối đa %(max)s tin nhắn trong mỗi cuộc trò chuyện.')
                    % {'max': MAX_PINNED_MESSAGES}
                }
            )
        message.pinned_at = timezone.now()
        message.pinned_by_role = str(role)
    else:
        if message.pinned_at is None:
            return message
        message.pinned_at = None
        message.pinned_by_role = ''
    message.save(update_fields=['pinned_at', 'pinned_by_role'])
    push_message(conversation, message, updated=True)
    push_conversation_changed(conversation)
    return message
