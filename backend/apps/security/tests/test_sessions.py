"""Phiên & thiết bị toàn hệ thống, kill switch theo cổng, email thiết bị mới (GĐ4)."""

from unittest.mock import patch

from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import AdminAccessAuditLog, AuthEmailJob, AuthSession, User
from apps.accounts.services.auth_sessions import start_session
from apps.accounts.tests.factories import make_admin


class _Request:
    def __init__(self, ua, ip='198.51.100.4', country='VN'):
        self.META = {'REMOTE_ADDR': ip, 'HTTP_USER_AGENT': ua, 'HTTP_CF_IPCOUNTRY': country}


def _sign_in(user, ua, **kwargs):
    return start_session(user, RefreshToken.for_user(user), _Request(ua, **kwargs))


@override_settings(TRUSTED_PROXY_IPS=[])
class AdminSessionApiTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.root = make_admin('root@example.com', superuser=True)
        self.staff = make_admin('staff@example.com')
        self.candidate = User.objects.create_user('uv@example.com', 'Password@123')
        self.employer = User.objects.create_user(
            'ntd@example.com', 'Password@123', role=User.Role.EMPLOYER
        )
        self.uv_session = _sign_in(self.candidate, 'Mozilla/5.0 (iPhone) Safari', ip='203.0.113.5')
        self.ntd_session = _sign_in(self.employer, 'Mozilla/5.0 (Windows) Chrome', ip='203.0.113.6')
        self.client.force_authenticate(self.root)

    def test_superuser_lists_and_filters_live_sessions(self):
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.get(reverse('admin-security-session-list')).status_code, 403)

        self.client.force_authenticate(self.root)
        rows = self.client.get(
            reverse('admin-security-session-list'), {'portal': 'candidate'}
        ).json()['results']
        summary = self.client.get(reverse('admin-security-session-summary')).json()

        self.assertEqual([row['user_email'] for row in rows], ['uv@example.com'])
        self.assertEqual(rows[0]['country'], 'VN')
        self.assertEqual((summary['candidate']['count'], summary['employer']['count']), (1, 1))

    def test_revoking_selected_sessions_is_audited(self):
        response = self.client.post(
            reverse('admin-security-session-revoke'),
            {'session_ids': [str(self.uv_session.id)]},
            format='json',
        )

        self.assertEqual(response.json(), {'revoked': 1})
        self.uv_session.refresh_from_db()
        self.assertIsNotNone(self.uv_session.revoked_at)
        self.assertTrue(AdminAccessAuditLog.objects.filter(action='revoke_sessions_bulk').exists())

    def test_portal_kill_switch_bumps_revision_and_spares_the_actor(self):
        _sign_in(self.root, 'Mozilla/5.0 (Macintosh) Chrome')
        staff_revision = self.staff.auth_revision

        response = self.client.post(
            reverse('admin-security-session-revoke-portal'),
            {'portal': 'admin', 'reason': 'Nghi lộ token'},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.staff.refresh_from_db()
        self.root.refresh_from_db()
        self.assertEqual(self.staff.auth_revision, staff_revision + 1)
        self.assertTrue(
            AuthSession.objects.filter(user=self.root, revoked_at__isnull=True).exists()
        )
        self.assertTrue(
            AdminAccessAuditLog.objects.filter(action='revoke_portal_sessions').exists()
        )

    @override_settings(ADMIN_MFA_REQUIRED=True)
    def test_kill_switch_needs_recent_reauthentication(self):
        response = self.client.post(
            reverse('admin-security-session-revoke-portal'), {'portal': 'candidate', 'reason': 'x'}
        )
        self.assertEqual(response.json()['code'], 'mfa_reauth_required')


@override_settings(SECURITY_NEW_DEVICE_EMAIL_ENABLED=True, TRUSTED_PROXY_IPS=[])
class NewDeviceNoticeTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user('uv@example.com', 'Password@123')

    def test_first_ever_and_known_devices_do_not_email(self):
        with (
            self.captureOnCommitCallbacks(execute=True),
            patch('apps.accounts.tasks.auth_email.deliver_auth_email_job.delay'),
        ):
            _sign_in(self.user, 'Mozilla/5.0 (iPhone) Safari', ip='203.0.113.1')
            _sign_in(self.user, 'Mozilla/5.0 (iPhone) Safari', ip='203.0.113.2')

        self.assertFalse(
            AuthEmailJob.objects.filter(kind=AuthEmailJob.Kind.NEW_DEVICE_NOTICE).exists()
        )

    def test_new_device_queues_a_localized_notice(self):
        _sign_in(self.user, 'Mozilla/5.0 (iPhone) Safari')
        with (
            self.captureOnCommitCallbacks(execute=True),
            patch('apps.accounts.tasks.auth_email.deliver_auth_email_job.delay'),
        ):
            _sign_in(self.user, 'Mozilla/5.0 (Windows NT 10.0) Chrome/131', country='SG')

        job = AuthEmailJob.objects.get(kind=AuthEmailJob.Kind.NEW_DEVICE_NOTICE)
        self.assertEqual(job.context['country'], 'SG')

        from apps.accounts.services.new_device import send_new_device_notice

        mail.outbox.clear()
        send_new_device_notice(self.user, job.context)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn('/tai-khoan/cai-dat-bao-mat', mail.outbox[0].body)
        self.assertIn('SG', mail.outbox[0].body)
