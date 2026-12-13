from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from apps.employers.tests.factories import make_candidate, make_recruiter

from ..domain import GOOGLE_MEET_SCOPE
from ..models import GoogleConnection
from ..services import google_client
from ..services.crypto import decrypt_token, encrypt_token
from ..services.google_client import GoogleApiError

CLIENT = 'apps.integrations.services.google_client'
GRANTED = f'openid https://www.googleapis.com/auth/userinfo.email {GOOGLE_MEET_SCOPE}'
TOKEN = {
    'access_token': 'access-1',
    'refresh_token': 'refresh-1',
    'expires_in': 3599,
    'scope': GRANTED,
}
PROFILE = {'sub': 'g-123', 'email': 'ntd@gmail.com'}


@override_settings(OAUTH_GOOGLE_CLIENT_ID='client-id', OAUTH_GOOGLE_CLIENT_SECRET='secret')
class GoogleIntegrationTests(TestCase):
    def setUp(self):
        cache.clear()
        self.user, _recruiter = make_recruiter()
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def authorize(self):
        response = self.client.post(reverse('employer-google-authorize'))
        self.assertEqual(response.status_code, 200)
        return parse_qs(urlparse(response.data['url']).query)

    def callback(self, state, code='code-1'):
        response = self.client.get(
            reverse('employer-google-callback'), {'code': code, 'state': state}
        )
        self.assertEqual(response.status_code, 302)
        return parse_qs(urlparse(response['Location']).query)['google'][0]

    def connect(self):
        query = self.authorize()
        with (
            patch(f'{CLIENT}.exchange_code', return_value=TOKEN),
            patch(f'{CLIENT}.fetch_userinfo', return_value=PROFILE),
        ):
            self.assertEqual(self.callback(query['state'][0]), 'connected')
        return GoogleConnection.objects.get(user=self.user)

    def test_authorize_url_asks_offline_access_for_meet_scope_only(self):
        query = self.authorize()
        self.assertEqual(query['access_type'], ['offline'])
        self.assertEqual(query['prompt'], ['consent'])
        self.assertEqual(query['scope'], [f'openid email {GOOGLE_MEET_SCOPE}'])
        self.assertEqual(query['login_hint'], [self.user.email])

    def test_callback_stores_encrypted_refresh_token_and_reports_status(self):
        connection = self.connect()
        self.assertNotIn('refresh-1', connection.refresh_token_ciphertext)
        self.assertEqual(decrypt_token(connection.refresh_token_ciphertext), 'refresh-1')
        status = self.client.get(reverse('employer-google-connection')).data
        self.assertEqual(
            {k: status[k] for k in ('available', 'connected', 'status', 'email')},
            {'available': True, 'connected': True, 'status': 'connected', 'email': 'ntd@gmail.com'},
        )

    def test_state_is_single_use(self):
        state = self.authorize()['state'][0]
        with (
            patch(f'{CLIENT}.exchange_code', return_value=TOKEN),
            patch(f'{CLIENT}.fetch_userinfo', return_value=PROFILE),
        ):
            self.assertEqual(self.callback(state), 'connected')
            self.assertEqual(self.callback(state), 'expired')
        self.assertEqual(self.callback('forged'), 'expired')

    def test_denied_consent_and_missing_meet_scope(self):
        response = self.client.get(reverse('employer-google-callback'), {'error': 'access_denied'})
        self.assertIn('google=denied', response['Location'])
        state = self.authorize()['state'][0]
        token = {**TOKEN, 'scope': 'openid email'}
        with (
            patch(f'{CLIENT}.exchange_code', return_value=token),
            patch(f'{CLIENT}.revoke') as revoke,
        ):
            self.assertEqual(self.callback(state), 'scope_missing')
        revoke.assert_called_once_with('refresh-1')
        self.assertFalse(GoogleConnection.objects.exists())

    def test_create_meet_link_refreshes_token_once_and_caches_it(self):
        self.connect()
        space = {'meetingUri': 'https://meet.google.com/abc-defg-hij'}
        with (
            patch(f'{CLIENT}.refresh_access_token', return_value=TOKEN) as refresh,
            patch(f'{CLIENT}.create_space', return_value=space) as create,
        ):
            first = self.client.post(reverse('employer-google-meet-links'))
            second = self.client.post(reverse('employer-google-meet-links'))
        self.assertEqual(first.status_code, 201)
        self.assertEqual(first.data, {'meeting_url': 'https://meet.google.com/abc-defg-hij'})
        self.assertEqual(second.status_code, 201)
        refresh.assert_called_once_with('refresh-1')
        create.assert_called_with('access-1', {'accessType': 'OPEN'})

    def test_open_access_rejected_falls_back_to_default_space(self):
        self.connect()
        space = {'meetingUri': 'https://meet.google.com/abc-defg-hij'}
        with (
            patch(f'{CLIENT}.refresh_access_token', return_value=TOKEN),
            patch(
                f'{CLIENT}.create_space',
                side_effect=[GoogleApiError('INVALID_ARGUMENT', 400), space],
            ) as create,
        ):
            response = self.client.post(reverse('employer-google-meet-links'))
        self.assertEqual(response.status_code, 201)
        self.assertEqual(create.call_args_list[-1].args, ('access-1',))

    def test_revoked_grant_expires_connection_and_asks_reconnect(self):
        self.connect()
        with patch(
            f'{CLIENT}.refresh_access_token', side_effect=GoogleApiError('invalid_grant', 400)
        ):
            response = self.client.post(reverse('employer-google-meet-links'))
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data['code'], 'google_reconnect_required')
        connection = GoogleConnection.objects.get(user=self.user)
        self.assertEqual(connection.status, GoogleConnection.Status.EXPIRED)
        again = self.client.post(reverse('employer-google-meet-links'))
        self.assertEqual(again.data['code'], 'google_reconnect_required')

    def test_meet_api_forbidden_is_reported_as_unavailable(self):
        self.connect()
        with (
            patch(f'{CLIENT}.refresh_access_token', return_value=TOKEN),
            patch(f'{CLIENT}.create_space', side_effect=GoogleApiError('PERMISSION_DENIED', 403)),
        ):
            response = self.client.post(reverse('employer-google-meet-links'))
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.data['code'], 'google_meet_unavailable')

    def test_meet_link_requires_connection(self):
        response = self.client.post(reverse('employer-google-meet-links'))
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data['code'], 'google_not_connected')

    def test_disconnect_revokes_at_google_and_deletes_row(self):
        self.connect()
        with (
            patch(f'{CLIENT}.revoke') as revoke,
            self.captureOnCommitCallbacks(execute=True),
        ):
            response = self.client.delete(reverse('employer-google-connection'))
        self.assertEqual(response.status_code, 204)
        revoke.assert_called_once_with('refresh-1')
        self.assertFalse(GoogleConnection.objects.exists())
        self.assertFalse(self.client.get(reverse('employer-google-connection')).data['connected'])

    def test_candidate_cannot_use_google_integration(self):
        candidate = make_candidate('uv@example.com')
        self.client.force_authenticate(candidate)
        self.assertEqual(self.client.get(reverse('employer-google-connection')).status_code, 403)
        self.assertEqual(self.client.post(reverse('employer-google-meet-links')).status_code, 403)

    @override_settings(OAUTH_GOOGLE_CLIENT_ID='')
    def test_unconfigured_client_hides_feature(self):
        self.assertFalse(self.client.get(reverse('employer-google-connection')).data['available'])
        response = self.client.post(reverse('employer-google-authorize'))
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.data['code'], 'google_not_configured')

    @override_settings(IS_PRODUCTION=True, GOOGLE_INTEGRATION_TOKEN_ENCRYPTION_KEY='')
    def test_production_without_encryption_key_hides_feature(self):
        self.assertFalse(self.client.get(reverse('employer-google-connection')).data['available'])


class GoogleClientTests(TestCase):
    def test_error_body_becomes_google_api_error(self):
        response = type(
            'R',
            (),
            {'ok': False, 'status_code': 400, 'json': lambda self: {'error': 'invalid_grant'}},
        )()
        with patch('requests.request', return_value=response):
            with self.assertRaises(GoogleApiError) as raised:
                google_client.refresh_access_token('t')
        self.assertEqual((raised.exception.code, raised.exception.status), ('invalid_grant', 400))

    def test_unreadable_ciphertext_asks_reconnect(self):
        from ..services.errors import GoogleIntegrationError

        self.assertEqual(decrypt_token(encrypt_token('x')), 'x')
        with self.assertRaises(GoogleIntegrationError):
            decrypt_token('not-a-token')
