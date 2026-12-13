from rest_framework import serializers

from ...models import GoogleConnection


class GoogleConnectionStatusSerializer(serializers.Serializer):
    available = serializers.BooleanField()
    connected = serializers.BooleanField()
    status = serializers.ChoiceField(choices=GoogleConnection.Status.choices, allow_null=True)
    email = serializers.EmailField(allow_blank=True)
    connected_at = serializers.DateTimeField(allow_null=True)


class GoogleMeetLinkSerializer(serializers.Serializer):
    meeting_url = serializers.URLField()
