from rest_framework import serializers

from apps.accounts.models import AuthSession


class AdminSessionQuerySerializer(serializers.Serializer):
    portal = serializers.ChoiceField(
        choices=['candidate', 'employer', 'admin'], required=False, allow_blank=True
    )
    q = serializers.CharField(required=False, allow_blank=True, max_length=254)
    ip = serializers.IPAddressField(required=False, allow_blank=True)
    country = serializers.CharField(required=False, allow_blank=True, max_length=2)
    auth_method = serializers.CharField(required=False, allow_blank=True, max_length=20)
    idle_minutes = serializers.IntegerField(required=False, min_value=1, max_value=60 * 24 * 30)
    ordering = serializers.CharField(required=False, allow_blank=True, max_length=40)


class AdminSessionSerializer(serializers.ModelSerializer):
    user_public_id = serializers.CharField(source='user.public_id', read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)

    class Meta:
        model = AuthSession
        fields = [
            'id',
            'portal',
            'user_public_id',
            'user_email',
            'device_label',
            'user_agent',
            'ip_address',
            'country',
            'auth_method',
            'created_at',
            'last_seen_at',
            'expires_at',
        ]


class _PortalCount(serializers.Serializer):
    count = serializers.IntegerField()
    users = serializers.IntegerField()


class AdminSessionSummarySerializer(serializers.Serializer):
    candidate = _PortalCount()
    employer = _PortalCount()
    admin = _PortalCount()
    total = serializers.IntegerField()


class AdminSessionRevokeSerializer(serializers.Serializer):
    session_ids = serializers.ListField(
        child=serializers.UUIDField(), required=False, max_length=200
    )
    ip = serializers.IPAddressField(required=False)


class AdminPortalRevokeSerializer(serializers.Serializer):
    portal = serializers.ChoiceField(choices=['candidate', 'employer', 'admin'])
    reason = serializers.CharField(max_length=500)
