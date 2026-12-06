"""Thả cảm xúc vào tin: mỗi phía một cảm xúc, không tạo tin mới hay tính chưa đọc."""

from django.db import transaction
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, ValidationError

from ..domain import REACTION_EMOJIS
from ..models import Message
from .messages import ensure_can_send, lock_conversation
from .realtime import push_message


@transaction.atomic
def react_to_message(user, role, public_id, message_id, emoji):
    """Đặt (``emoji``) hoặc gỡ (``''``) cảm xúc của phía ``role``; trả tin đã cập nhật."""
    if emoji and emoji not in REACTION_EMOJIS:
        raise ValidationError({'emoji': _('Cảm xúc không hợp lệ.')})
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
    field = Message.reaction_field(role)
    if getattr(message, field) != emoji:
        setattr(message, field, emoji)
        message.save(update_fields=[field])
        push_message(conversation, message, updated=True)
    return message
