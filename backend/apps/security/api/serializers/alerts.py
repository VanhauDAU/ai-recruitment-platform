from rest_framework import serializers

from ...domain import ALERT_TRANSITIONS, IPRuleAction
from ...models import IPRule, SecurityAlert


class SecurityAlertQuerySerializer(serializers.Serializer):
    status = serializers.CharField(required=False, allow_blank=True, max_length=40)
    severity = serializers.CharField(required=False, allow_blank=True, max_length=60)
    rule = serializers.CharField(required=False, allow_blank=True, max_length=40)
    ip = serializers.IPAddressField(required=False, allow_blank=True)
    ordering = serializers.CharField(required=False, allow_blank=True, max_length=40)


class SecurityAlertSerializer(serializers.ModelSerializer):
    user_public_id = serializers.CharField(source='user.public_id', default='', read_only=True)
    user_email = serializers.CharField(source='user.email', default='', read_only=True)
    handled_by_email = serializers.CharField(source='handled_by.email', default='', read_only=True)

    class Meta:
        model = SecurityAlert
        fields = [
            'id',
            'rule',
            'severity',
            'status',
            'user_public_id',
            'user_email',
            'ip',
            'evidence',
            'occurrences',
            'first_seen_at',
            'last_seen_at',
            'handled_by_email',
            'handled_at',
            'note',
            'incident_deadline',
        ]


class SecurityAlertSummarySerializer(serializers.Serializer):
    total = serializers.IntegerField()
    active = serializers.IntegerField()
    open = serializers.IntegerField()
    acknowledged = serializers.IntegerField()
    resolved = serializers.IntegerField()
    false_positive = serializers.IntegerField()
    urgent = serializers.IntegerField()
    incident = serializers.IntegerField()


class SecurityAlertActionSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=[*ALERT_TRANSITIONS, 'escalate'])
    note = serializers.CharField(required=False, allow_blank=True, max_length=1000)


class IPRuleSerializer(serializers.ModelSerializer):
    created_by_email = serializers.CharField(source='created_by.email', default='', read_only=True)

    class Meta:
        model = IPRule
        fields = [
            'id',
            'cidr',
            'action',
            'reason',
            'source',
            'expires_at',
            'created_by_email',
            'alert',
            'created_at',
        ]
        read_only_fields = ['source', 'created_by_email', 'created_at']


class IPRuleCreateSerializer(serializers.Serializer):
    cidr = serializers.CharField(max_length=64)
    action = serializers.ChoiceField(choices=IPRuleAction.choices, default=IPRuleAction.BLOCK)
    reason = serializers.CharField(max_length=500)
    expires_at = serializers.DateTimeField(required=False, allow_null=True)
    alert = serializers.PrimaryKeyRelatedField(
        queryset=SecurityAlert.objects.all(), required=False, allow_null=True
    )
