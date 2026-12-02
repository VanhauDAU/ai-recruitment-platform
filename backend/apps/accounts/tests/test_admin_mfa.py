"""TOTP bắt buộc cho quản trị viên (ADR-0037)."""

from unittest.mock import patch

from django.core.cache import cache
from django.test import SimpleTestCase, override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.domain import totp
from apps.accounts.models import AdminAccessAuditLog, AdminMfaDevice, User
from apps.accounts.services import admin_mfa
from apps.accounts.tests.factories import make_admin
from apps.security.models import SecurityEvent


class TotpTests(SimpleTestCase):
    def test_rfc6238_reference_vector(self):
        # RFC 6238 phụ lục B, SHA-1, T=59 → 94287082 (8 chữ số); 6 chữ số cuối là 287082.
        secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
        self.assertEqual(totp.code_at(secret, 59 // 30), '287082')

    def test_drift_and_replay_window(self):
        secret = totp.new_secret()
        code = totp.code_at(secret, totp.current_step(1_000_000))
        step = totp.matching_step(secret, code, now=1_000_000 + 30)
        self.assertIsNotNone(step)
        self.assertIsNone(totp.matching_step(secret, code, now=1_000_000, after_step=step))
        self.assertIsNone(totp.matching_step(secret, '12a456', now=1_000_000))


@override_settings(
    ADMIN_MFA_REQUIRED=True,
    RECAPTCHA_SECRET_KEY='',
    DEBUG=True,
    ALLOWED_HOSTS=['testserver'],
)
class AdminMfaLoginTests(APITestCase):
    password = 'Password@123'

    def setUp(self):
        cache.clear()
        self.admin = User.objects.create_user(
            email='ops@example.com', password=self.password, role=User.Role.ADMIN
        )

    def _login(self):
        response = self.client.post(
            reverse('auth-login'),
            {
                'email': self.admin.email,
                'password': self.password,
                'captcha_token': 'x',
                'portal': 'admin',
            },
        )
        self.assertEqual(response.status_code, 200, response.data)
        return response.json()

    def _code(self, secret, offset=0):
        return totp.code_at(secret, totp.current_step() + offset)

    def _enroll(self):
        challenge = self._login()
        setup = self.client.post(
            reverse('auth-admin-mfa-setup'), {'mfa_token': challenge['mfa_token']}
        ).json()
        verify = self.client.post(
            reverse('auth-admin-mfa-verify'),
            {'mfa_token': challenge['mfa_token'], 'code': self._code(setup['secret'])},
        )
        return setup['secret'], verify

    def test_password_alone_gives_a_challenge_not_a_session(self):
        body = self._login()

        self.assertEqual(body['mfa_required'], True)
        self.assertTrue(body['enrollment_required'])
        self.assertNotIn('access', body)
        self.assertNotIn('procv_refresh_admin', self.client.cookies)

    def test_enrollment_issues_session_and_one_time_backup_codes(self):
        secret, verify = self._enroll()

        self.assertEqual(verify.status_code, 200, verify.data)
        self.assertTrue(verify.json()['access'])
        self.assertEqual(len(verify.json()['backup_codes']), totp.BACKUP_CODE_COUNT)
        device = AdminMfaDevice.objects.get(user=self.admin)
        self.assertIsNotNone(device.confirmed_at)
        self.assertNotIn(secret, device.secret_encrypted)
        self.assertTrue(AdminAccessAuditLog.objects.filter(action='self_mfa_enable').exists())

    def test_second_login_needs_a_fresh_code_and_rejects_replay(self):
        secret, verify = self._enroll()
        used = self._code(secret)

        challenge = self._login()
        self.assertFalse(challenge['enrollment_required'])
        replay = self.client.post(
            reverse('auth-admin-mfa-verify'), {'mfa_token': challenge['mfa_token'], 'code': used}
        )
        self.assertEqual(replay.status_code, status.HTTP_400_BAD_REQUEST)

        with patch('apps.accounts.domain.totp.current_step', return_value=totp.current_step() + 1):
            fresh = self.client.post(
                reverse('auth-admin-mfa-verify'),
                {'mfa_token': challenge['mfa_token'], 'code': self._code(secret, 1)},
            )
        self.assertEqual(fresh.status_code, 200, fresh.data)
        session = self.admin.auth_sessions.order_by('-created_at').first()
        self.assertEqual(session.auth_method, 'mfa')

    def test_backup_code_works_once(self):
        _secret, verify = self._enroll()
        backup = verify.json()['backup_codes'][0]

        first = self._login()
        ok = self.client.post(
            reverse('auth-admin-mfa-verify'), {'mfa_token': first['mfa_token'], 'code': backup}
        )
        second = self._login()
        again = self.client.post(
            reverse('auth-admin-mfa-verify'), {'mfa_token': second['mfa_token'], 'code': backup}
        )

        self.assertEqual(ok.status_code, 200, ok.data)
        self.assertEqual(again.status_code, 400)

    def test_five_wrong_codes_burn_the_challenge_and_are_recorded(self):
        secret, _verify = self._enroll()
        challenge = self._login()
        url = reverse('auth-admin-mfa-verify')
        for _attempt in range(5):
            self.client.post(url, {'mfa_token': challenge['mfa_token'], 'code': '000000'})

        burned = self.client.post(
            url, {'mfa_token': challenge['mfa_token'], 'code': self._code(secret, 1)}
        )

        self.assertEqual(burned.status_code, 400)
        self.assertIn('mfa_token', burned.json())
        self.assertEqual(SecurityEvent.objects.filter(kind='mfa_failed').count(), 5)

    def test_challenge_is_bound_to_the_client(self):
        challenge = self._login()
        response = self.client.post(
            reverse('auth-admin-mfa-setup'),
            {'mfa_token': challenge['mfa_token']},
            HTTP_USER_AGENT='other-device',
        )
        self.assertEqual(response.status_code, 400)


@override_settings(ADMIN_MFA_REQUIRED=True, ADMIN_REAUTH_MAX_AGE_MINUTES=10)
class AdminReauthAndResetTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.root = make_admin('root@example.com', superuser=True)
        self.ops = make_admin('ops@example.com')
        AdminMfaDevice.objects.create(
            user=self.ops, secret_encrypted=admin_mfa._encrypt(totp.new_secret())
        )

    def test_sensitive_actions_demand_recent_reauthentication(self):
        self.client.force_authenticate(self.root)
        export = self.client.get(reverse('admin-audit-log-export'))
        reset = self.client.post(
            reverse('admin-account-mfa-reset', args=[self.ops.public_id]),
            {'reason': 'mất điện thoại'},
        )

        self.assertEqual(export.status_code, 403)
        self.assertEqual(export.json()['code'], 'mfa_reauth_required')
        self.assertEqual(reset.json()['code'], 'mfa_reauth_required')

    def test_reset_removes_device_and_is_audited(self):
        with patch('apps.accounts.services.admin_mfa.require_recent_reauth'):
            self.client.force_authenticate(self.root)
            response = self.client.post(
                reverse('admin-account-mfa-reset', args=[self.ops.public_id]),
                {'reason': 'mất điện thoại'},
            )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(AdminMfaDevice.objects.filter(user=self.ops).exists())
        self.assertTrue(AdminAccessAuditLog.objects.filter(action='reset_account_mfa').exists())

    def test_status_endpoint_reports_enrollment(self):
        self.client.force_authenticate(self.root)
        body = self.client.get(reverse('auth-admin-mfa')).json()
        self.assertEqual((body['required'], body['enabled']), (True, False))


class PermissionMatrixTests(APITestCase):
    def test_matrix_reflects_require_superuser_on_views(self):
        root = make_admin('root@example.com', superuser=True)
        self.client.force_authenticate(root)
        rows = self.client.get(reverse('admin-security-permission-matrix')).json()
        index = {(row['path'], row['method']): row for row in rows}

        self.assertTrue(index[('/api/admin/security/ip-rules/', 'POST')]['superuser_only'])
        self.assertTrue(index[('/api/admin/audit-logs/export/', 'GET')]['superuser_only'])
        self.assertFalse(index[('/api/admin/audit-logs/', 'GET')]['superuser_only'])
        self.assertFalse(any('(?P<' in path for path, _method in index))
