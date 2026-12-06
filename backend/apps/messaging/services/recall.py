"""Thu hồi tin: người gửi gỡ nội dung với cả hai phía trong ``RECALL_WINDOW_SECONDS``."""

from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, PermissionDenied

from common.storage.r2 import private_media_storage

from ..domain import RECALL_WINDOW_SECONDS
from ..models import Message
from .messages import lock_conversation
from .realtime import push_conversation_changed, push_message

RECALLABLE_KINDS = (
    Message.Kind.TEXT,
    Message.Kind.JOB,
    Message.Kind.CV,
    Message.Kind.FILE,
    Message.Kind.IMAGE,
)


@transaction.atomic
def recall_message(user, role, public_id, message_id):
    """Xóa nội dung, tệp và cảm xúc của tin mình gửi; trả tin đã cập nhật.

    Không xét khóa hội thoại (chặn, đóng): gỡ nội dung của chính mình luôn được phép.
    Thu hồi lại tin đã thu hồi trả nguyên tin (bấm hai lần, mạng chập chờn).
    """
    conversation = lock_conversation(user, role, public_id)
    message = (
        Message.objects.select_related('interview__application', 'cv_version', 'reply_to')
        .filter(
            conversation=conversation,
            public_id=message_id,
            sender=user,
            sender_role=str(role),
            kind__in=RECALLABLE_KINDS,
            erased_at__isnull=True,
        )
        .first()
    )
    if message is None:
        raise NotFound
    if message.recalled_at is not None:
        return message
    now = timezone.now()
    if now - message.created_at > timedelta(seconds=RECALL_WINDOW_SECONDS):
        raise PermissionDenied(
            _('Chỉ thu hồi được tin trong %(seconds)s giây sau khi gửi.')
            % {'seconds': RECALL_WINDOW_SECONDS}
        )
    was_pinned = message.pinned_at is not None
    key = message.attachment_key
    message.body = ''
    message.payload = {}
    message.cv_version = None
    message.attachment_key = ''
    message.attachment_name = ''
    message.attachment_type = ''
    message.attachment_size = 0
    message.candidate_reaction = ''
    message.recruiter_reaction = ''
    message.pinned_at = None
    message.pinned_by_role = ''
    message.recalled_at = now
    message.save()
    if message.seq == conversation.last_seq:
        conversation.last_message_preview = ''
        conversation.last_message_kind = 'recalled'
        conversation.save(update_fields=['last_message_preview', 'last_message_kind'])
    if key:
        transaction.on_commit(lambda: private_media_storage().delete(key))
    push_message(conversation, message, updated=True)
    if was_pinned:
        push_conversation_changed(conversation)
    return message
