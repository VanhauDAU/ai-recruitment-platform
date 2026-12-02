"""Luật phát hiện, vòng đời cảnh báo, quy tắc IP và API cảnh báo (GĐ2)."""

from unittest.mock import MagicMock, patch

from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import AdminAccessAuditLog
from apps.accounts.tests.factories import make_admin
from apps.security.domain import AlertRule, AlertStatus, IPRuleAction
from apps.security.models import IPRule, SecurityAlert
from apps.security.services import create_ip_rule, raise_alert
from apps.security.services.notify import send_alert_to_telegram
from common.security.signals import emit_security_event


class _Request:
    def __init__(self, ip, country=''):
        self.META = {'REMOTE_ADDR': ip, 'HTTP_USER_AGENT': 'agent', 'HTTP_CF_IPCOUNTRY': country}


@override_settings(
    TRUSTED_PROXY_IPS=[], SECURITY_AUTO_BLOCK_MINUTES=60, SECURITY_IP_RULES_ENABLED=True
)
class DetectionRuleTests(TestCase):
    def setUp(self):
        cache.clear()

    def _fail(self, ip, identifier):
        emit_security_event(
            'login_failed', request=_Request(ip), identifier=identifier, portal='candidate'
        )

    def test_brute_force_on_one_account_raises_one_merged_alert(self):
        for _attempt in range(12):
            self._fail('198.51.100.1', 'victim@example.com')

        alert = SecurityAlert.objects.get(rule=AlertRule.BRUTE_FORCE_ACCOUNT)
        self.assertEqual(alert.occurrences, 3)
        self.assertEqual(alert.evidence['failures'], 12)

    def test_credential_stuffing_alerts_and_auto_blocks_the_ip(self):
        for index in range(20):
            self._fail('203.0.113.9', f'user{index}@example.com')

        alert = SecurityAlert.objects.get(rule=AlertRule.CREDENTIAL_STUFFING)
        self.assertEqual(alert.severity, 'high')
        rule = IPRule.objects.get(cidr='203.0.113.9')
        self.assertEqual((rule.action, rule.source, rule.alert_id), ('block', 'auto', alert.pk))

        response = self.client.get('/api/public/jobs/', REMOTE_ADDR='203.0.113.9')
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json()['code'], 'ip_blocked')

    def test_refresh_reuse_raises_high_alert_immediately(self):
        user = make_admin('root@example.com', superuser=True)
        emit_security_event('refresh_reuse', user=user, metadata={'session_id': 'x'})

        self.assertTrue(
            SecurityAlert.objects.filter(rule=AlertRule.REFRESH_TOKEN_REUSE, user=user).exists()
        )

    @override_settings(SECURITY_ADMIN_HOME_COUNTRIES=['VN'])
    def test_admin_sign_in_from_new_ip_or_abroad_is_flagged(self):
        admin = make_admin('ops@example.com')
        emit_security_event('login_success', request=_Request('192.0.2.1', 'VN'), user=admin)
        self.assertFalse(SecurityAlert.objects.exists())

        emit_security_event('login_success', request=_Request('192.0.2.50', 'US'), user=admin)

        alert = SecurityAlert.objects.get(rule=AlertRule.ADMIN_NEW_LOCATION)
        self.assertEqual(sorted(alert.evidence['reasons']), ['foreign_country', 'new_ip'])

    def test_new_alert_triggers_realtime_badge_refresh(self):
        with patch('apps.security.services.notify.notify_admin_queue') as notify:
            raise_alert(rule='throttle_abuse', severity='low', fingerprint='x')
            raise_alert(rule='throttle_abuse', severity='low', fingerprint='x')

        notify.assert_called_once_with('security_alerts')


@override_settings(SECURITY_IP_RULES_ENABLED=True)
class IPRuleServiceTests(TestCase):
    def setUp(self):
        cache.clear()
        self.admin = make_admin('root@example.com', superuser=True)

    def test_admin_allowlist_limits_only_the_admin_api(self):
        create_ip_rule(
            actor=None, cidr='10.0.0.0/24', action=IPRuleAction.ALLOW_ADMIN, reason='VPN'
        )

        self.assertEqual(
            self.client.get('/api/admin/audit-logs/', REMOTE_ADDR='192.0.2.7').status_code, 403
        )
        self.assertNotEqual(
            self.client.get('/api/admin/audit-logs/', REMOTE_ADDR='10.0.0.5').status_code, 403
        )
        self.assertNotEqual(
            self.client.get('/api/public/jobs/', REMOTE_ADDR='192.0.2.7').status_code, 403
        )

    def test_invalid_or_too_wide_ranges_are_rejected(self):
        from django.core.exceptions import ValidationError

        for cidr in ('not-an-ip', '10.0.0.0/8'):
            with self.assertRaises(ValidationError):
                create_ip_rule(actor=None, cidr=cidr, action=IPRuleAction.BLOCK, reason='x')


@override_settings(TRUSTED_PROXY_IPS=[])
class AlertApiTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.superuser = make_admin('root@example.com', superuser=True)
        self.staff = make_admin('staff@example.com')
        self.alert = raise_alert(rule='refresh_token_reuse', severity='high', fingerprint='fp')

    def test_superuser_lists_summary_and_handles_alert_with_audit(self):
        self.client.force_authenticate(self.staff)
        self.assertEqual(
            self.client.get(reverse('admin-security-alert-list')).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(self.superuser)
        summary = self.client.get(reverse('admin-security-alert-summary')).json()
        self.assertEqual((summary['active'], summary['urgent']), (1, 1))

        url = reverse('admin-security-alert-act', args=[self.alert.pk])
        self.assertEqual(
            self.client.post(url, {'action': 'resolve', 'note': 'đã đổi mật khẩu'}).status_code, 200
        )
        self.alert.refresh_from_db()
        self.assertEqual(self.alert.status, AlertStatus.RESOLVED)
        self.assertEqual(self.client.post(url, {'action': 'acknowledge'}).status_code, 400)
        self.assertTrue(
            AdminAccessAuditLog.objects.filter(action='security_alert_resolve').exists()
        )

    def test_escalation_sets_the_72_hour_notice_deadline(self):
        self.client.force_authenticate(self.superuser)
        url = reverse('admin-security-alert-act', args=[self.alert.pk])
        response = self.client.post(url, {'action': 'escalate'})

        self.assertEqual(response.status_code, 200, response.data)
        self.alert.refresh_from_db()
        self.assertEqual(self.alert.severity, 'critical')
        self.assertAlmostEqual(
            (self.alert.incident_deadline - self.alert.handled_at).total_seconds(),
            72 * 3600,
            delta=5,
        )

    def test_ip_rule_api_refuses_self_lockout_and_records_audit(self):
        self.client.force_authenticate(self.superuser)
        url = reverse('admin-security-ip-rule-list')

        own = self.client.post(url, {'cidr': '127.0.0.1', 'reason': 'thử'})
        self.assertEqual(own.status_code, status.HTTP_400_BAD_REQUEST)
        allow_other = self.client.post(
            url, {'cidr': '10.9.0.0/24', 'action': 'allow_admin', 'reason': 'VPN'}
        )
        self.assertEqual(allow_other.status_code, status.HTTP_400_BAD_REQUEST)

        created = self.client.post(url, {'cidr': '198.51.100.0/24', 'reason': 'botnet'})
        self.assertEqual(created.status_code, status.HTTP_201_CREATED, created.data)
        self.assertEqual([row['cidr'] for row in self.client.get(url).json()], ['198.51.100.0/24'])
        delete = self.client.delete(
            reverse('admin-security-ip-rule-detail', args=[created.json()['id']])
        )
        self.assertEqual(delete.status_code, status.HTTP_204_NO_CONTENT)
        actions = set(AdminAccessAuditLog.objects.values_list('action', flat=True))
        self.assertTrue({'security_ip_rule_create', 'security_ip_rule_delete'} <= actions)

    def test_queue_summary_carries_alert_badge_for_superusers_only(self):
        self.client.force_authenticate(self.staff)
        self.assertNotIn('security_alerts', self.client.get('/api/admin/dashboard/queues/').json())
        self.client.force_authenticate(self.superuser)
        badge = self.client.get('/api/admin/dashboard/queues/').json()['security_alerts']
        self.assertEqual(badge, {'count': 1, 'overdue': 1})


@override_settings(TELEGRAM_BOT_TOKEN='token', SECURITY_TELEGRAM_CHAT_ID='42')
class TelegramAlertTests(TestCase):
    def test_urgent_alert_message_has_rule_ip_and_admin_link(self):
        alert = raise_alert(
            rule='credential_stuffing', severity='high', fingerprint='s', ip='203.0.113.9'
        )
        session = MagicMock()
        session.post.return_value.status_code = 200

        self.assertTrue(send_alert_to_telegram(alert.pk, is_new=True, session=session))
        payload = session.post.call_args.kwargs['json']
        self.assertEqual(payload['chat_id'], '42')
        self.assertIn('203.0.113.9', payload['text'])
        self.assertIn(f'/bao-mat/canh-bao?alert={alert.pk}', payload['text'])
