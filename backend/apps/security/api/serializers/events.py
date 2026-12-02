from datetime import datetime, time, timedelta

from django.utils import timezone
from rest_framework import serializers

from ...models import SecurityEvent


def day_bounds(validated):
    """``date_from``/``date_to`` (ngày, giờ máy chủ) → mốc datetime nửa mở [from, to)."""
    bounds = {}
    tz = timezone.get_current_timezone()
    if validated.get('date_from'):
        bounds['date_from'] = datetime.combine(validated['date_from'], time.min, tzinfo=tz)
    if validated.get('date_to'):
        bounds['date_to'] = datetime.combine(
            validated['date_to'] + timedelta(days=1), time.min, tzinfo=tz
        )
    return bounds


class SecurityEventQuerySerializer(serializers.Serializer):
    kind = serializers.CharField(required=False, allow_blank=True, max_length=400)
    severity = serializers.CharField(required=False, allow_blank=True, max_length=100)
    portal = serializers.ChoiceField(
        choices=['candidate', 'employer', 'admin'], required=False, allow_blank=True
    )
    ip = serializers.IPAddressField(required=False, allow_blank=True)
    user = serializers.CharField(required=False, allow_blank=True, max_length=64)
    identifier = serializers.CharField(required=False, allow_blank=True, max_length=254)
    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)
    ordering = serializers.CharField(required=False, allow_blank=True, max_length=40)

    def filters(self):
        data = self.validated_data
        return {
            'kind': data.get('kind'),
            'severity': data.get('severity'),
            'portal': data.get('portal'),
            'ip': data.get('ip'),
            'user_public_id': data.get('user'),
            'identifier': data.get('identifier'),
            'ordering': data.get('ordering'),
            **day_bounds(data),
        }


class SecurityEventSerializer(serializers.ModelSerializer):
    user_public_id = serializers.CharField(source='user.public_id', default='', read_only=True)
    user_email = serializers.CharField(source='user.email', default='', read_only=True)

    class Meta:
        model = SecurityEvent
        fields = [
            'id',
            'kind',
            'severity',
            'portal',
            'user_public_id',
            'user_email',
            'ip',
            'country',
            'user_agent',
            'session_id',
            'metadata',
            'created_at',
        ]
