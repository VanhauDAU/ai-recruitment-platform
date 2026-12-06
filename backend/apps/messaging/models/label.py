"""Nhãn tự đặt để phân loại hội thoại; mỗi tài khoản một bộ, phía bên kia không thấy."""

from django.conf import settings
from django.db import models
from django.db.models.functions import Lower

from common.db.public_id import generate_public_id

from ..domain import LABEL_COLORS, MAX_LABEL_NAME_CHARS
from .conversation import Conversation


class ConversationLabel(models.Model):
    public_id = models.CharField(max_length=50, unique=True, editable=False)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='conversation_labels',
        db_index=False,
    )
    name = models.CharField(max_length=MAX_LABEL_NAME_CHARS)
    color = models.CharField(
        max_length=10, choices=[(color, color) for color in LABEL_COLORS], default='gray'
    )
    conversations = models.ManyToManyField(Conversation, related_name='labels', blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name', 'id']
        constraints = [
            models.UniqueConstraint('owner', Lower('name'), name='uniq_conversation_label_name'),
        ]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.public_id:
            self.public_id = generate_public_id('lbl')
        super().save(*args, **kwargs)
