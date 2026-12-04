"""Nhật ký gửi email, ngân sách theo mức ưu tiên, hết hạn mức 550 và trang admin Email."""

import smtplib
from datetime import timedelta
from unittest.mock import patch

from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.tests.factories import make_admin
from common.email import EmailPriority, send_html_email

from ..domain import PROVIDER_PAUSE_KEY
from ..models import EmailDelivery, SiteSetting
from ..services import purge_expired_email_deliveries
from ..services.email_delivery import quota_alert_text

SEND = 'django.core.mail.EmailMultiAlternatives.send'
QUOTA_ERROR = smtplib.SMTPDataError(550, b'You have reached your daily email sending quota.')


def send(kind='job_digest', priority=EmailPriority.BULK, to='ung.vien@gmail.com'):
    return send_html_email(
        kind=kind, priority=priority, subject='S', text='T', html='<p>T</p>', to=to
    )


def set_budget(value):
    SiteSetting.objects.update_or_create(
        key='email_daily_budget',
        defaults={'value': value, 'value_type': SiteSetting.ValueType.NUMBER},
    )


def already_sent(count, *, hours_ago=1):
    created_at = timezone.now() - timedelta(hours=hours_ago)
    EmailDelivery.objects.bulk_create(
        EmailDelivery(
            kind='welcome',
            priority='bulk',
            status='sent',
            recipient_domain='gmail.com',
            created_at=created_at,
        )
        for _ in range(count)
    )


class EmailDeliveryLogTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_each_send_is_logged_with_domain_only(self):
        self.assertTrue(send('password_reset', EmailPriority.CRITICAL, 'Nguyen.Van.A@Gmail.com'))

        row = EmailDelivery.objects.get()
        self.assertEqual(
            (row.kind, row.priority, row.status, row.recipient_domain, row.error),
            ('password_reset', 'critical', 'sent', 'gmail.com', ''),
        )

    @override_settings(EMAIL_SKIP_RESERVED_DOMAINS=True)
    def test_reserved_domain_is_logged_as_skipped(self):
        self.assertFalse(send(to='ntd1@demo.local'))

        self.assertEqual(
            list(EmailDelivery.objects.values_list('status', 'recipient_domain', 'error')),
            [('skipped', 'demo.local', 'reserved_domain')],
        )

    def test_transport_failure_is_logged_and_raised(self):
        with patch(SEND, side_effect=OSError('connection reset')), self.assertRaises(OSError):
            send()

        row = EmailDelivery.objects.get()
        self.assertEqual((row.status, row.error), ('failed', 'OSError: connection reset'))

    def test_purge_keeps_recent_rows_only(self):
        already_sent(2, hours_ago=31 * 24)
        already_sent(1)

        self.assertEqual(purge_expired_email_deliveries(), 2)
        self.assertEqual(EmailDelivery.objects.count(), 1)


class EmailBudgetTests(TestCase):
    def setUp(self):
        cache.clear()
        set_budget(10)

    def test_bulk_is_deferred_from_sixty_percent(self):
        already_sent(5)
        self.assertTrue(send())

        self.assertFalse(send())
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(
            EmailDelivery.objects.filter(status='deferred').values_list('error', flat=True).get(),
            'daily_budget',
        )

    def test_transactional_is_held_from_ninety_percent_and_critical_always_goes(self):
        already_sent(8)
        self.assertTrue(send('interview_calendar', EmailPriority.TRANSACTIONAL))
        self.assertFalse(send('interview_calendar', EmailPriority.TRANSACTIONAL))

        already_sent(5)
        self.assertTrue(send('password_reset', EmailPriority.CRITICAL))
        self.assertEqual(len(mail.outbox), 2)

    def test_only_the_last_twenty_four_hours_count(self):
        already_sent(10, hours_ago=25)

        self.assertTrue(send())

    def test_zero_budget_means_unlimited(self):
        set_budget(0)
        already_sent(500)

        self.assertTrue(send())


@override_settings(TELEGRAM_BOT_TOKEN='token', SECURITY_TELEGRAM_CHAT_ID='-100')
class ProviderQuotaTests(TestCase):
    def setUp(self):
        cache.clear()

    @patch('apps.sitecontent.tasks.email_delivery.send_email_quota_alert.delay')
    def test_quota_550_pauses_non_critical_mail_and_alerts_once_a_day(self, alert):
        with self.captureOnCommitCallbacks(execute=True):
            with patch(SEND, side_effect=QUOTA_ERROR):
                self.assertFalse(send('interview_calendar', EmailPriority.TRANSACTIONAL))
                self.assertFalse(send('password_reset', EmailPriority.CRITICAL))

        self.assertEqual(alert.call_count, 1)
        self.assertTrue(cache.get(PROVIDER_PAUSE_KEY))
        self.assertEqual(
            sorted(EmailDelivery.objects.values_list('status', flat=True)), ['failed', 'failed']
        )
        self.assertTrue(
            EmailDelivery.objects.filter(error__startswith='provider_quota: 550').count() == 2
        )

        # Trong lúc tạm dừng: email giao dịch/hàng loạt hoãn, không gọi nhà cung cấp.
        with patch(SEND) as transport:
            self.assertFalse(send('review_invitation', EmailPriority.TRANSACTIONAL))
            self.assertTrue(send('password_reset', EmailPriority.CRITICAL))
        self.assertEqual(transport.call_count, 1)
        self.assertEqual(
            EmailDelivery.objects.filter(status='deferred').values_list('error', flat=True).get(),
            'provider_quota_paused',
        )

    def test_alert_text_links_to_the_admin_page(self):
        already_sent(3)

        text = quota_alert_text()

        self.assertIn('24 giờ qua: 3', text)
        self.assertIn('/email', text)


class AdminEmailOverviewTests(APITestCase):
    def setUp(self):
        cache.clear()
        set_budget(100)
        self.admin = make_admin('root@example.com', superuser=True)

    def test_overview_reports_budget_trend_kinds_and_problems(self):
        already_sent(3)
        EmailDelivery.objects.create(
            kind='interview_calendar',
            priority='transactional',
            status='failed',
            recipient_domain='gmail.com',
            error='provider_quota: 550 quota',
        )
        EmailDelivery.objects.create(
            kind='job_digest', priority='bulk', status='deferred', error='daily_budget'
        )
        already_sent(4, hours_ago=8 * 24)
        self.client.force_authenticate(self.admin)

        body = self.client.get(reverse('site-admin-email-overview')).json()

        self.assertEqual((body['budget'], body['sent_24h']), (100, 3))
        self.assertEqual(body['limits'], {'transactional': 90, 'bulk': 60})
        self.assertEqual(body['last_24h']['failed'], 1)
        self.assertEqual(len(body['days']), 7)
        self.assertEqual(sum(day['sent'] for day in body['days']), 3)
        kinds = {row['kind']: row for row in body['kinds']}
        self.assertEqual(kinds['welcome']['sent'], 3)
        self.assertEqual(kinds['interview_calendar']['label'], 'Lịch phỏng vấn')
        self.assertEqual([row['status'] for row in body['recent_problems']], ['deferred', 'failed'])
        self.assertFalse(body['provider_paused'])

    def test_requires_superuser(self):
        url = reverse('site-admin-email-overview')
        self.assertEqual(self.client.get(url).status_code, 401)

        self.client.force_authenticate(make_admin('staff@example.com'))
        self.assertEqual(self.client.get(url).status_code, 403)
