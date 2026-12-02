from rest_framework import serializers


class AdminMfaTokenSerializer(serializers.Serializer):
    mfa_token = serializers.CharField(max_length=1000)


class AdminMfaVerifySerializer(AdminMfaTokenSerializer):
    code = serializers.CharField(max_length=20)


class AdminMfaCodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=20)


class AdminMfaResetSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500)


class AdminMfaStatusSerializer(serializers.Serializer):
    required = serializers.BooleanField()
    enabled = serializers.BooleanField()
    confirmed_at = serializers.DateTimeField(allow_null=True)
    backup_codes_remaining = serializers.IntegerField()


class AdminMfaSetupSerializer(serializers.Serializer):
    secret = serializers.CharField()
    otpauth_url = serializers.CharField()


class AdminMfaVerifyResultSerializer(serializers.Serializer):
    access = serializers.CharField()
    backup_codes = serializers.ListField(child=serializers.CharField(), allow_null=True)


class AdminMfaBackupCodesSerializer(serializers.Serializer):
    backup_codes = serializers.ListField(child=serializers.CharField())


class AdminMfaReauthResultSerializer(serializers.Serializer):
    reauthenticated_at = serializers.DateTimeField()
