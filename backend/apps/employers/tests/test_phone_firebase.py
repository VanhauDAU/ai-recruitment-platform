"""Firebase Phone Auth channel: config handoff, ID-token checks and the API contract."""

import time
from types import SimpleNamespace
from unittest.mock import patch

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from django.core.cache import cache
from django.test import SimpleTestCase, override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from ..models import PhoneOtp
from ..services.phone_challenges.firebase import FirebaseTokenError, verify_firebase_id_token
from ..services.sms_provider import (
    SmsProviderMisconfigured,
    get_sms_provider,
    sms_configuration_errors,
)
from .factories import make_recruiter

PROJECT = 'procv-test'
FIREBASE_SETTINGS = {
    'EMPLOYER_SMS_OTP_ENABLED': True,
    'EMPLOYER_SMS_PROVIDER': 'firebase',
    'FIREBASE_PROJECT_ID': PROJECT,
    'FIREBASE_WEB_API_KEY': 'web-key',
    'FIREBASE_AUTH_DOMAIN': f'{PROJECT}.firebaseapp.com',
    'IS_PRODUCTION': False,
}
SIGNING_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
JWK_CLIENT = 'apps.employers.services.phone_challenges.firebase._jwk_client'


def _jwk_stub(key=SIGNING_KEY):
    return SimpleNamespace(
        get_signing_key_from_jwt=lambda _token: SimpleNamespace(key=key.public_key())
    )


def _unreachable(_token):
    raise jwt.PyJWKClientConnectionError('down')


def firebase_token(phone='+84912345678', *, auth_time=None, audience=PROJECT, key=SIGNING_KEY):
    now = int(time.time())
    claims = {
        'iss': f'https://securetoken.google.com/{audience}',
        'aud': audience,
        'sub': 'firebase-uid',
        'iat': now,
        'exp': now + 3600,
        'auth_time': now if auth_time is None else auth_time,
    }
    if phone:
        claims['phone_number'] = phone
    return jwt.encode(claims, key, algorithm='RS256', headers={'kid': 'k1'})


@override_settings(**FIREBASE_SETTINGS)
class FirebaseTokenTests(SimpleTestCase):
    def test_accepts_a_token_for_this_project(self):
        with patch(JWK_CLIENT, return_value=_jwk_stub()):
            claims = verify_firebase_id_token(firebase_token())
        self.assertEqual(claims['phone_number'], '+84912345678')

    def test_rejects_other_project_foreign_key_and_missing_phone(self):
        other_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        cases = {
            'audience': firebase_token(audience='other-project'),
            'signature': firebase_token(key=other_key),
            'phone': firebase_token(phone=''),
            'garbage': 'not-a-jwt',
        }
        for name, token in cases.items():
            with self.subTest(name), patch(JWK_CLIENT, return_value=_jwk_stub()):
                with self.assertRaises(FirebaseTokenError) as raised:
                    verify_firebase_id_token(token)
                self.assertFalse(raised.exception.retryable)

    def test_unreachable_google_keys_is_retryable(self):
        stub = SimpleNamespace(get_signing_key_from_jwt=_unreachable)
        with patch(JWK_CLIENT, return_value=stub):
            with self.assertRaises(FirebaseTokenError) as raised:
                verify_firebase_id_token(firebase_token())
        self.assertTrue(raised.exception.retryable)

    def test_readiness_needs_project_and_web_key_and_has_no_server_provider(self):
        with override_settings(FIREBASE_PROJECT_ID='', FIREBASE_WEB_API_KEY=''):
            errors = sms_configuration_errors(require_enabled=True)
        self.assertIn('FIREBASE_PROJECT_ID là bắt buộc.', errors)
        self.assertIn('FIREBASE_WEB_API_KEY là bắt buộc.', errors)
        with override_settings(IS_PRODUCTION=True):
            errors = sms_configuration_errors(require_enabled=True)
        self.assertFalse(any('Production chỉ cho phép' in error for error in errors))
        with self.assertRaises(SmsProviderMisconfigured):
            get_sms_provider()


@override_settings(**FIREBASE_SETTINGS)
class FirebasePhoneApiTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user, self.recruiter = make_recruiter(phone_verified=False)
        self.client.force_authenticate(user=self.user)

    def _start(self, phone='0912345678'):
        with patch(
            'apps.employers.services.phone_challenges.challenges.current_app.send_task'
        ) as send_task:
            response = self.client.post(reverse('employer-phone-send-otp'), {'phone': phone})
        send_task.assert_not_called()
        return response

    def _verify(self, challenge_id, token):
        with patch(JWK_CLIENT, return_value=_jwk_stub()):
            return self.client.post(
                reverse('employer-phone-verify'),
                {'challenge_id': challenge_id, 'firebase_id_token': token},
            )

    def test_start_hands_the_browser_firebase_config_without_a_server_otp(self):
        response = self._start()

        self.assertEqual(response.status_code, status.HTTP_202_ACCEPTED, response.data)
        self.assertEqual(response.data['channel'], 'firebase')
        self.assertEqual(response.data['status'], 'sent')
        self.assertTrue(response.data['can_verify'])
        self.assertEqual(
            response.data['firebase'],
            {
                'api_key': 'web-key',
                'auth_domain': f'{PROJECT}.firebaseapp.com',
                'project_id': PROJECT,
            },
        )
        challenge = PhoneOtp.objects.get(public_id=response.data['public_id'])
        self.assertEqual((challenge.otp_ciphertext, challenge.code_hash), ('', ''))

    def test_token_for_the_same_number_verifies_the_phone(self):
        challenge_id = self._start().data['public_id']

        response = self._verify(challenge_id, firebase_token())

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.recruiter.refresh_from_db()
        self.assertEqual(self.recruiter.verified_phone, '+84912345678')
        self.assertEqual(
            PhoneOtp.objects.get(public_id=challenge_id).dispatch_status,
            PhoneOtp.DispatchStatus.VERIFIED,
        )

    def test_other_number_or_old_sign_in_counts_as_a_wrong_code(self):
        challenge_id = self._start().data['public_id']
        tokens = (
            firebase_token('+84987654321'),
            firebase_token(auth_time=int(time.time()) - 3600),
        )
        for attempt, token in enumerate(tokens, start=1):
            response = self._verify(challenge_id, token)
            self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertEqual(response.data['code'], 'PHONE_CODE_INVALID')
            self.assertEqual(PhoneOtp.objects.get(public_id=challenge_id).attempts, attempt)
        self.recruiter.refresh_from_db()
        self.assertIsNone(self.recruiter.phone_verified_at)

    def test_google_outage_is_retryable_and_does_not_burn_an_attempt(self):
        challenge_id = self._start().data['public_id']
        stub = SimpleNamespace(get_signing_key_from_jwt=_unreachable)
        with patch(JWK_CLIENT, return_value=stub):
            response = self.client.post(
                reverse('employer-phone-verify'),
                {'challenge_id': challenge_id, 'firebase_id_token': firebase_token()},
            )

        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(response.data['code'], 'PHONE_PROVIDER_UNAVAILABLE')
        self.assertEqual(PhoneOtp.objects.get(public_id=challenge_id).attempts, 0)
