"""Nhãn hội thoại của người gọi: tạo, sửa, xóa và gắn vào hội thoại."""

from django.db import IntegrityError, transaction
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, ValidationError

from ..domain import MAX_LABELS_PER_USER
from ..models import ConversationLabel


def _save(label):
    try:
        with transaction.atomic():
            label.save()
    except IntegrityError as error:
        raise ValidationError({'name': [_('Bạn đã có nhãn với tên này.')]}) from error
    return label


def create_label(user, *, name, color):
    if ConversationLabel.objects.filter(owner=user).count() >= MAX_LABELS_PER_USER:
        raise ValidationError(
            {'name': [_('Tối đa %(count)s nhãn.') % {'count': MAX_LABELS_PER_USER}]}
        )
    return _save(ConversationLabel(owner=user, name=name, color=color))


def owned_label(user, public_id):
    label = ConversationLabel.objects.filter(owner=user, public_id=public_id).first()
    if label is None:
        raise NotFound
    return label


def update_label(label, **fields):
    for key, value in fields.items():
        setattr(label, key, value)
    return _save(label)


def set_conversation_labels(user, conversation, label_ids):
    """Thay toàn bộ nhãn của người gọi trên hội thoại; nhãn của người khác giữ nguyên."""
    labels = list(ConversationLabel.objects.filter(owner=user, public_id__in=set(label_ids)))
    if len(labels) != len(set(label_ids)):
        raise ValidationError({'labels': [_('Nhãn không tồn tại.')]})
    with transaction.atomic():
        conversation.labels.remove(*conversation.labels.filter(owner=user))
        conversation.labels.add(*labels)
    return sorted(labels, key=lambda label: (label.name.lower(), label.pk))
