from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.translation import gettext as _
from drf_spectacular.utils import (
    extend_schema,
    extend_schema_view,
    inline_serializer,
)
from rest_framework import generics, serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.api.permissions import IsEmployer
from common.api.throttling import ClientIPScopedRateThrottle, with_account_write_cap
from common.http.client_ip import client_ip

from ...models import PhoneOtp
from ...services import (
    DpaPolicyChanged,
    DpaPolicyUnavailable,
    PhoneChallengeError,
    accept_recruiter_dpa,
    get_or_create_recruiter,
    get_sms_phone_challenge,
    phone_challenge_snapshot,
    start_sms_phone_verification,
    verify_sms_phone_challenge,
)
from ..exceptions import (
    DpaPolicyChangedResponse,
    DpaPolicyUnavailableResponse,
    PhoneChallengeResponse,
)
from ..serializers import (
    EmployerDpaAcceptanceSerializer,
    RecruiterProfileSerializer,
)


@extend_schema_view(
    get=extend_schema(summary='Hồ sơ nhà tuyển dụng của tôi', tags=['employer']),
    put=extend_schema(summary='Cập nhật chức danh của tôi', tags=['employer']),
    patch=extend_schema(summary='Cập nhật chức danh của tôi', tags=['employer']),
)
class RecruiterMeView(generics.RetrieveUpdateAPIView):
    """Hồ sơ nhà tuyển dụng của tôi + trạng thái onboarding 5 bước."""

    serializer_class = RecruiterProfileSerializer
    permission_classes = [IsEmployer]

    def get_object(self):
        # A GET still creates the profile: the response is the profile itself,
        # including its public_id, so there is nothing to answer without one.
        return get_or_create_recruiter(self.request.user)


FIREBASE_CONFIG_FIELD = inline_serializer(
    'EmployerPhoneFirebaseConfig',
    fields={
        'api_key': serializers.CharField(),
        'auth_domain': serializers.CharField(),
        'project_id': serializers.CharField(),
    },
    required=False,
)


class SendPhoneOtpView(APIView):
    permission_classes = [IsEmployer]
    throttle_classes = with_account_write_cap(ClientIPScopedRateThrottle)
    throttle_scope = 'employer_phone_send'

    @extend_schema(
        summary='Tạo challenge xác thực số điện thoại (server gửi SMS hoặc trả cấu hình Firebase)',
        request=inline_serializer(
            'SendPhoneOtp',
            fields={'phone': serializers.CharField(required=False)},
        ),
        responses={
            202: inline_serializer(
                'EmployerPhoneChallenge',
                fields={
                    'public_id': serializers.CharField(),
                    'purpose': serializers.CharField(),
                    'channel': serializers.ChoiceField(choices=PhoneOtp.Channel.choices),
                    'firebase': FIREBASE_CONFIG_FIELD,
                    'status': serializers.CharField(),
                    'failure_code': serializers.CharField(),
                    'expires_at': serializers.DateTimeField(),
                    'attempts_remaining': serializers.IntegerField(),
                    'can_verify': serializers.BooleanField(),
                    'can_retry': serializers.BooleanField(),
                },
            )
        },
        tags=['employer'],
    )
    def post(self, request):
        phone = (request.data.get('phone') or request.user.phone or '').strip()
        if not phone:
            raise ValidationError({'phone': _('Nhập số điện thoại cần xác thực.')})
        try:
            challenge = start_sms_phone_verification(user=request.user, phone=phone)
        except (PhoneChallengeError, DjangoValidationError) as error:
            if isinstance(error, PhoneChallengeError):
                raise PhoneChallengeResponse(error) from error
            raise ValidationError({'phone': error.message}) from error
        return Response(phone_challenge_snapshot(challenge), status=status.HTTP_202_ACCEPTED)


class PhoneChallengeView(APIView):
    permission_classes = [IsEmployer]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'employer_phone_status'

    @extend_schema(
        summary='Đọc trạng thái challenge SMS của chính nhà tuyển dụng',
        responses=inline_serializer(
            'EmployerPhoneChallengeStatus',
            fields={
                'public_id': serializers.CharField(),
                'purpose': serializers.CharField(),
                'channel': serializers.ChoiceField(choices=PhoneOtp.Channel.choices),
                'firebase': FIREBASE_CONFIG_FIELD,
                'status': serializers.CharField(),
                'failure_code': serializers.CharField(),
                'expires_at': serializers.DateTimeField(),
                'attempts_remaining': serializers.IntegerField(),
                'can_verify': serializers.BooleanField(),
                'can_retry': serializers.BooleanField(),
            },
        ),
        tags=['employer'],
    )
    def get(self, request, public_id):
        try:
            challenge = get_sms_phone_challenge(user=request.user, public_id=public_id)
        except PhoneChallengeError as error:
            raise PhoneChallengeResponse(error) from error
        return Response(phone_challenge_snapshot(challenge))


class VerifyPhoneOtpView(APIView):
    permission_classes = [IsEmployer]
    throttle_classes = with_account_write_cap(ClientIPScopedRateThrottle)
    throttle_scope = 'employer_phone_verify'

    @extend_schema(
        summary='Xác thực số điện thoại bằng mã OTP hoặc ID token Firebase',
        request=inline_serializer(
            'VerifyPhoneOtp',
            fields={
                'challenge_id': serializers.CharField(),
                'code': serializers.CharField(required=False),
                'firebase_id_token': serializers.CharField(required=False),
            },
        ),
        responses={200: RecruiterProfileSerializer},
        tags=['employer'],
    )
    def post(self, request):
        challenge_id = (request.data.get('challenge_id') or '').strip()
        code = (request.data.get('code') or '').strip()
        firebase_id_token = (request.data.get('firebase_id_token') or '').strip()
        if not challenge_id:
            raise ValidationError({'challenge_id': _('Thiếu yêu cầu xác thực.')})
        if not code and not firebase_id_token:
            raise ValidationError({'code': _('Nhập mã xác thực.')})
        try:
            recruiter = verify_sms_phone_challenge(
                user=request.user,
                public_id=challenge_id,
                code=code,
                firebase_id_token=firebase_id_token,
            )
        except PhoneChallengeError as error:
            raise PhoneChallengeResponse(error) from error
        return Response(RecruiterProfileSerializer(recruiter, context={'request': request}).data)


class AcceptDpaView(APIView):
    permission_classes = [IsEmployer]

    @extend_schema(
        summary='Chấp nhận thỏa thuận xử lý dữ liệu cá nhân với ứng viên',
        request=EmployerDpaAcceptanceSerializer,
        responses={200: RecruiterProfileSerializer},
        tags=['employer'],
    )
    def post(self, request):
        serializer = EmployerDpaAcceptanceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token = request.auth
        auth_session_id = token.get('sid') if hasattr(token, 'get') else None
        try:
            recruiter = accept_recruiter_dpa(
                request.user,
                expected_policy_version=serializer.validated_data['policy_version'],
                expected_document_sha256=serializer.validated_data['document_sha256'],
                ip_address=client_ip(request),
                auth_session_id=auth_session_id,
                user_agent=request.META.get('HTTP_USER_AGENT', ''),
            )
        except DpaPolicyChanged as error:
            raise DpaPolicyChangedResponse() from error
        except DpaPolicyUnavailable as error:
            raise DpaPolicyUnavailableResponse() from error
        return Response(RecruiterProfileSerializer(recruiter, context={'request': request}).data)
