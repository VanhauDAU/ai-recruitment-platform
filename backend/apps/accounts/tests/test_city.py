from hashlib import sha256
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

from django.test import override_settings
from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.services import city, oauth

from ..models import CityProfile, User
from .factories import GOOGLE_PROFILE, oauth_state_for

TOKEN = 'test-service-key-only-0000000000000000'


@override_settings(
    CITY_SERVICE_TOKEN=TOKEN, CITY_GAME_URL='https://game.test/', ALLOWED_HOSTS=['testserver']
)
class CityTests(APITestCase):
    def test_login_sync_and_revocation(self):
        verifier = 'a' * 64
        binding = sha256(verifier.encode()).hexdigest()
        state = oauth_state_for(self.client, next_path='/kham-pha/?city=' + binding)
        with (
            patch.object(oauth, 'exchange_code', return_value='provider-token'),
            patch.object(oauth, 'fetch_profile', return_value={**GOOGLE_PROFILE, 'avatar': ''}),
            patch('apps.accounts.tasks.queue_welcome_email'),
            patch.object(oauth, 'queue_registration_notice'),
        ):
            reply = self.client.get(
                reverse('auth-oauth-callback', args=['google']), {'state': state, 'code': 'abc'}
            )
        self.assertEqual(reply.status_code, 302)
        self.assertTrue(reply.url.startswith('https://game.test/#city_code='))
        code = parse_qs(urlparse(reply.url).fragment)['city_code'][0]
        endpoint = reverse('auth-city-service', args=['exchange'])
        data = {'code': code, 'verifier': verifier}
        self.assertEqual(self.client.post(endpoint, data).status_code, 403)
        self.client.credentials(HTTP_X_CITY_SERVICE=TOKEN)
        result = self.client.post(endpoint, data, format='json')
        self.assertEqual(result.status_code, 200)
        self.assertNotIn('email', result.data)
        self.assertEqual(self.client.post(endpoint, data).status_code, 403)
        record = CityProfile.objects.get(player_id=result.data['player'])
        self.assertEqual(record.user.email, GOOGLE_PROFILE['email'])
        admin = reverse('auth-city-service', args=['admin'])
        who = {'player': result.data['player'], 'revision': result.data['revision']}
        account = reverse('auth-city-service', args=['account'])
        self.assertEqual(
            self.client.post(account, who, format='json').data['email'], GOOGLE_PROFILE['email']
        )
        google_photo = 'https://lh3.googleusercontent.com/a/portrait=s96-c'
        oauth.resolve_user('google', {**GOOGLE_PROFILE, 'avatar': google_photo}, 'main')
        identity = self.client.post(account, who, format='json').data
        self.assertEqual(identity['googlePhoto'], google_photo.replace('s96', 's256'))
        self.assertNotIn('googlePhoto', result.data)
        self.assertNotIn('picture', record.progress)
        self.assertEqual(
            self.client.post(
                account, {**who, 'revision': who['revision'] + 1}, format='json'
            ).status_code,
            403,
        )
        oauth.resolve_user(
            'google', {**GOOGLE_PROFILE, 'avatar': 'https://other.test/avatar'}, 'main'
        )
        self.assertEqual(self.client.post(account, who, format='json').data['googlePhoto'], '')
        with override_settings(CITY_ADMIN_EMAIL='different@example.com'):
            self.assertFalse(self.client.post(admin, who, format='json').data['admin'])
        # ProCV keeps the admin and Google candidate accounts in separate portals.
        supervisor = User.objects.create_superuser(email=GOOGLE_PROFILE['email'])
        self.assertNotEqual(supervisor.pk, record.user_id)
        with override_settings(CITY_ADMIN_EMAIL=GOOGLE_PROFILE['email'].upper()):
            self.assertTrue(self.client.post(admin, who, format='json').data['admin'])
            invalid = {**who, 'revision': who['revision'] + 1}
            self.assertFalse(self.client.post(admin, invalid, format='json').data['admin'])
        progress = {
            'xp': 112,
            'coins': 42,
            'rod': 2,
            'stock': {'17': 4},
            'rodDurability': [30, 0, 56, 0],
            'lureCounts': [0, 0, 0, 0],
            'chairs': [1, 0, 0, 0],
            'neck': 2,
            'outfits': {'8': {'shirt': 6, 'hat': 10}},
            'shirtRecall1': True,
        }
        payload = {
            **result.data,
            'progress': {**progress, 'cv': 'no'},
            'version': result.data['version'] + 1,
        }
        save = reverse('auth-city-service', args=['save'])
        self.assertEqual(self.client.post(save, payload, format='json').status_code, 200)
        payload['progress'] = {'coins': 999}
        self.client.post(save, payload, format='json')
        record.refresh_from_db()
        self.assertEqual(record.progress, progress)
        user = record.user
        user.is_active = False
        user.save(update_fields=['is_active'])
        self.assertEqual(self.client.post(save, payload, format='json').status_code, 403)

    def test_cancellation_returns_to_game(self):
        state = oauth_state_for(self.client, next_path='/kham-pha/?city=' + '2' * 64)
        reply = self.client.get(
            reverse('auth-oauth-callback', args=['google']),
            {'state': state, 'error': 'access_denied'},
        )
        self.assertEqual(reply.url, 'https://game.test/#city_error=access_denied')

    def test_challenge_accepts_new_and_legacy_game_paths(self):
        binding = 'b' * 64
        for prefix in ('/procv-city/', '/kham-pha/'):
            self.assertEqual(city.challenge('google', 'main', f'{prefix}?city={binding}'), binding)
        self.assertIsNone(city.challenge('google', 'main', f'/khac/?city={binding}'))
