"""Tổng quan bảo mật và nhật ký truy cập dữ liệu cá nhân (GĐ5)."""

from django.core.cache import cache
from django.test import override_settings
from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.accounts.tests.factories import make_admin
from apps.security.models import SecurityEvent
from apps.security.services import raise_alert, record_event


@override_settings(TRUSTED_PROXY_IPS=[])
class OverviewTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.root = make_admin('root@example.com', superuser=True)
        self.staff = make_admin('staff@example.com')

    def test_superuser_gets_kpis_trend_and_posture(self):
        record_event('login_failed', identifier='a@example.com')
        raise_alert(rule='refresh_token_reuse', severity='high', fingerprint='x')
        self.client.force_authenticate(self.root)

        body = self.client.get(reverse('admin-security-overview')).json()

        self.assertEqual(body['kpis']['failed_logins_24h'], 1)
        self.assertEqual(body['alerts']['urgent'], 1)
        self.assertEqual(len(body['trend']), 14)
        self.assertEqual(body['trend'][-1]['login_failed'], 1)
        posture = {item['key']: item['ok'] for item in body['posture']}
        self.assertFalse(posture['admins_enrolled'])
        self.assertEqual(body['admins']['without_mfa'], 2)

        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.get(reverse('admin-security-overview')).status_code, 403)


class PiiAccessTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.root = make_admin('root@example.com', superuser=True)
        self.staff = make_admin('staff@example.com')
        self.candidate = User.objects.create_user('uv@example.com', 'Password@123')

    def test_revealing_a_profile_is_logged_and_scoped_per_admin(self):
        self.client.force_authenticate(self.staff)
        self.client.get(
            reverse('admin-account-profile', args=[self.candidate.public_id]), {'reveal': '1'}
        )
        record_event('pii_access', user=self.root, metadata={'resource': 'user_cv', 'subject': 'x'})

        event = SecurityEvent.objects.get(kind='pii_access', user=self.staff)
        self.assertEqual(
            event.metadata, {'resource': 'account_profile', 'subject': self.candidate.public_id}
        )
        own = self.client.get(reverse('admin-security-pii-access-list'), {'scope': 'all'}).json()[
            'results'
        ]
        self.assertEqual([row['user_email'] for row in own], ['staff@example.com'])

        self.client.force_authenticate(self.root)
        everyone = self.client.get(
            reverse('admin-security-pii-access-list'), {'scope': 'all'}
        ).json()['results']
        by_subject = self.client.get(
            reverse('admin-security-pii-access-list'),
            {'scope': 'all', 'subject': self.candidate.public_id},
        ).json()['results']
        self.assertEqual(len(everyone), 2)
        self.assertEqual(len(by_subject), 1)
