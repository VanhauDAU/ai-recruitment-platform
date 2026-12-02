"""Sự kiện bảo mật: nơi phát, gộp trùng, bất biến, dọn theo hạn và API superuser."""

from datetime import timedelta
from unittest.mock import patch

from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.accounts.tests.factories import make_admin
from apps.security.domain import EventKind, hash_identifier
from apps.security.models import SecurityEvent
from apps.security.services import purge_expired_security_events, record_event
from common.security.signals import emit_security_event


@override_settings(
    RECAPTCHA_SECRET_KEY='',
    DEBUG=True,
    ALLOWED_HOSTS=['testserver'],
    TRUSTED_PROXY_IPS=[],
)
class AuthenticationEventTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(email='uv@example.com', password='Password@123')

    def _login(self, password, email='uv@example.com'):
        return self.client.post(
            reverse('auth-login'),
            {'email': email, 'password': password, 'captcha_token': 'x', 'portal': 'main'},
            HTTP_USER_AGENT='Mozilla/5.0 (Macintosh) Chrome/131',
            HTTP_CF_IPCOUNTRY='vn',
        )

    def test_successful_login_records_session_and_request_fingerprint(self):
        response = self._login('Password@123')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        event = SecurityEvent.objects.get(kind=EventKind.LOGIN_SUCCESS)
        self.assertEqual(event.user, self.user)
        self.assertEqual(event.portal, 'candidate')
        self.assertEqual(event.ip, '127.0.0.1')
        self.assertEqual(event.country, 'VN')
        self.assertIn('Chrome', event.user_agent)
        self.assertEqual(event.metadata['auth_method'], 'password')

    def test_failed_login_stores_hashed_identifier_never_the_email(self):
        self._login('wrong-password')
        self._login('whatever', email='ghost@example.com')

        failures = SecurityEvent.objects.filter(kind=EventKind.LOGIN_FAILED).order_by('id')
        self.assertEqual(
            [event.metadata['reason'] for event in failures], ['bad_password', 'unknown_account']
        )
        self.assertEqual(failures[0].identifier_hash, hash_identifier('UV@example.com'))
        self.assertIsNone(failures[0].user)
        stored = ''.join(str(value) for value in failures.values_list())
        self.assertNotIn('uv@example.com', stored)
        self.assertNotIn('ghost@example.com', stored)

    def test_throttled_login_is_recorded_once_per_window(self):
        for _attempt in range(8):
            self._login('wrong-password')

        blocked = SecurityEvent.objects.filter(kind=EventKind.THROTTLE_BLOCKED)
        self.assertEqual(blocked.count(), 1)
        self.assertEqual(blocked.get().metadata['scope'], 'login')

    def test_logout_all_and_password_reset_request_are_recorded(self):
        self.client.force_authenticate(self.user)
        self.client.post(reverse('auth-logout-all'))
        self.client.force_authenticate(None)
        with patch('apps.accounts.services.password_reset.cooldown_remaining', return_value=1):
            self.client.post(
                reverse('auth-password-reset'),
                {'email': 'uv@example.com', 'captcha_token': 'x', 'portal': 'main'},
            )

        kinds = set(SecurityEvent.objects.values_list('kind', flat=True))
        self.assertTrue(
            {EventKind.LOGOUT_ALL, EventKind.PASSWORD_RESET_REQUESTED}.issubset(kinds), kinds
        )


class SecurityEventModelTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_events_are_append_only(self):
        event = record_event('login_failed', identifier='a@example.com')

        with self.assertRaises(RuntimeError):
            event.save()
        with self.assertRaises(RuntimeError):
            event.delete()

    def test_receiver_errors_never_break_the_caller(self):
        emit_security_event('not-a-kind')  # ValueError trong receiver bị nuốt và log

        self.assertFalse(SecurityEvent.objects.exists())

    def test_purge_keeps_events_inside_retention(self):
        old = record_event('login_success')
        fresh = record_event('logout')
        SecurityEvent.objects.filter(pk=old.pk).update(
            created_at=timezone.now() - timedelta(days=400)
        )

        self.assertEqual(purge_expired_security_events(), 1)
        self.assertEqual(list(SecurityEvent.objects.values_list('pk', flat=True)), [fresh.pk])


class SecurityEventApiTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.superuser = make_admin('root@example.com', superuser=True)
        self.staff = make_admin('staff@example.com')
        self.url = reverse('admin-security-event-list')

    def test_only_superuser_can_list_and_filters_apply(self):
        record_event('login_failed', identifier='a@example.com', portal='candidate')
        record_event('login_success', user=self.staff)

        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.get(self.url).status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(self.superuser)
        response = self.client.get(
            self.url, {'kind': 'login_failed', 'identifier': 'A@example.com'}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual([row['kind'] for row in response.json()['results']], ['login_failed'])

        invalid = self.client.get(self.url, {'ip': 'not-an-ip'})
        self.assertEqual(invalid.status_code, status.HTTP_400_BAD_REQUEST)

    def test_forbidden_admin_api_calls_are_recorded(self):
        self.client.force_authenticate(self.staff)
        self.client.get(self.url)

        event = SecurityEvent.objects.get(kind=EventKind.ADMIN_PERMISSION_DENIED)
        self.assertEqual(event.user, self.staff)
        self.assertEqual(event.metadata['path'], self.url)
