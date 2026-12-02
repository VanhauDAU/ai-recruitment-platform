from datetime import datetime, time, timedelta

from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework import serializers

from ...models import AdminAccessAuditLog


class AdminAuditLogSerializer(serializers.ModelSerializer):
    """Một dòng nhật ký. ``actor_email`` rỗng khi thao tác đến từ CLI/seed."""

    actor_email = serializers.CharField(source='actor.email', default='', read_only=True)
    actor_public_id = serializers.CharField(source='actor.public_id', default='', read_only=True)

    class Meta:
        model = AdminAccessAuditLog
        fields = [
            'public_id',
            'action',
            'source',
            'actor_email',
            'actor_public_id',
            'actor_identifier',
            'target_type',
            'target_public_id',
            'payload',
            'ip',
            'user_agent',
            'created_at',
        ]


class AdminAuditLogQuerySerializer(serializers.Serializer):
    scope = serializers.ChoiceField(choices=['all'], required=False, allow_blank=True)
    action = serializers.CharField(required=False, allow_blank=True, max_length=400)
    target_type = serializers.CharField(required=False, allow_blank=True, max_length=32)
    target_public_id = serializers.CharField(required=False, allow_blank=True, max_length=64)
    actor = serializers.CharField(required=False, allow_blank=True, max_length=64)
    ip = serializers.IPAddressField(required=False, allow_blank=True)
    q = serializers.CharField(required=False, allow_blank=True, max_length=200)
    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)
    ordering = serializers.CharField(required=False, allow_blank=True, max_length=40)

    def validate(self, attrs):
        if (
            attrs.get('date_from')
            and attrs.get('date_to')
            and attrs['date_from'] > attrs['date_to']
        ):
            raise serializers.ValidationError(
                {'date_to': _('Ngày kết thúc phải sau ngày bắt đầu.')}
            )
        return attrs

    def filters(self):
        data = self.validated_data
        tz = timezone.get_current_timezone()
        filters = {
            'action': data.get('action', '').strip(),
            'target_type': data.get('target_type', '').strip(),
            'target_public_id': data.get('target_public_id', '').strip(),
            'actor_public_id': data.get('actor', '').strip(),
            'ip': data.get('ip') or None,
            'q': data.get('q', '').strip(),
            'ordering': data.get('ordering', ''),
        }
        if data.get('date_from'):
            filters['date_from'] = datetime.combine(data['date_from'], time.min, tzinfo=tz)
        if data.get('date_to'):
            filters['date_to'] = datetime.combine(
                data['date_to'] + timedelta(days=1), time.min, tzinfo=tz
            )
        return filters
