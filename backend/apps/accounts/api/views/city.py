"""Private server-to-server endpoint. Google credentials stay on ProCV."""

import secrets

from django.conf import settings
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from ...services import city


class CityExchangeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=80)
    verifier = serializers.RegexField(r'^[a-f0-9]{64}$')


class CityIdentitySerializer(serializers.Serializer):
    player = serializers.UUIDField()
    revision = serializers.IntegerField(min_value=0)


class CitySaveSerializer(CityIdentitySerializer):
    version = serializers.IntegerField(min_value=1, max_value=9007199254740991)
    progress = serializers.DictField()


@extend_schema(exclude=True)
class CityServiceView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request, operation):
        token = settings.CITY_SERVICE_TOKEN
        if len(token) < 32 or not secrets.compare_digest(
            token.encode(), request.headers.get('X-City-Service', '').encode()
        ):
            raise PermissionDenied()
        if operation == 'exchange':
            fields = CityExchangeSerializer(data=request.data)
            fields.is_valid(raise_exception=True)
            data = city.exchange(**fields.validated_data)
        elif operation == 'account':
            fields = CityIdentitySerializer(data=request.data)
            fields.is_valid(raise_exception=True)
            data = city.account_identity(**fields.validated_data)
        elif operation == 'admin':
            fields = CityIdentitySerializer(data=request.data)
            fields.is_valid(raise_exception=True)
            data = {'admin': city.admin_access(**fields.validated_data)}
        elif operation == 'save':
            fields = CitySaveSerializer(data=request.data)
            fields.is_valid(raise_exception=True)
            data = city.sync(**fields.validated_data)
        else:
            raise PermissionDenied()
        return Response(data, headers={'Cache-Control': 'no-store'})
