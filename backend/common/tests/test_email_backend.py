import smtplib
from unittest.mock import patch

from django.core import mail
from django.test import SimpleTestCase, override_settings

from common.email import (
    DeliveryHooks,
    EmailPriority,
    EmailStatus,
    is_quota_error,
    is_undeliverable_address,
    send_html_email,
    use_delivery_hooks,
)
from common.email.delivery import error_summary

SEND = 'django.core.mail.EmailMultiAlternatives.send'


class UndeliverableAddressTests(SimpleTestCase):
    def test_reserved_tlds_and_example_domains_are_undeliverable(self):
        for email in (
            'ntd1@demo.local',
            'a@b.test',
            'a@foo.example',
            'a@deleted.invalid',
            'a@localhost',
            'a@app.localhost',
            'a@example.com',
            'a@mail.example.net',
            'a@example.org',
            'A@DEMO.LOCAL',
            'a@demo.local.',
            'Tên <a@demo.local>',
        ):
            with self.subTest(email=email):
                self.assertTrue(is_undeliverable_address(email))

    def test_routable_or_malformed_addresses_are_left_to_the_transport(self):
        for email in (
            'a@gmail.com',
            'a@procv.site',
            'a@localmart.vn',
            'a@notexample.com',
            'a@example.com.vn',
            'a@test.com',
            '',
            None,
            'not-an-email',
        ):
            with self.subTest(email=email):
                self.assertFalse(is_undeliverable_address(email))


@override_settings(EMAIL_SKIP_RESERVED_DOMAINS=True)
class SendHtmlEmailTests(SimpleTestCase):
    def setUp(self):
        self.records = []
        self.quota_calls = []
        self.deferral = None
        hooks = DeliveryHooks(
            admit=lambda kind, priority: self.deferral,
            record=lambda **row: self.records.append(row),
            quota_exhausted=lambda: self.quota_calls.append(True),
        )
        self.enterContext(use_delivery_hooks(hooks))

    def send(self, to, priority=EmailPriority.TRANSACTIONAL):
        return send_html_email(
            kind='test_kind',
            priority=priority,
            subject='Chủ đề',
            text='Nội dung',
            html='<p>Nội dung</p>',
            to=to,
        )

    def statuses(self):
        return [(row['kind'], row['status'], row['error']) for row in self.records]

    def test_reserved_domain_is_skipped_without_reaching_the_outbox(self):
        with self.assertLogs('common.email.backend', 'INFO') as logs:
            self.assertFalse(self.send('x@demo.local'))

        self.assertEqual(mail.outbox, [])
        self.assertIn('@demo.local', logs.output[0])
        self.assertEqual(self.statuses(), [('test_kind', EmailStatus.SKIPPED, 'reserved_domain')])

    def test_routable_address_is_sent(self):
        self.assertTrue(self.send('x@gmail.com'))

        self.assertEqual([message.to for message in mail.outbox], [['x@gmail.com']])
        self.assertEqual(self.statuses(), [('test_kind', EmailStatus.SENT, '')])
        self.assertEqual(self.records[0]['recipient'], 'x@gmail.com')

    @override_settings(EMAIL_SKIP_RESERVED_DOMAINS=False)
    def test_switch_off_sends_to_reserved_domains(self):
        self.assertTrue(self.send('x@demo.local'))

        self.assertEqual(len(mail.outbox), 1)

    def test_admit_hook_defers_without_sending(self):
        self.deferral = 'daily_budget'

        self.assertFalse(self.send('x@gmail.com', EmailPriority.BULK))

        self.assertEqual(mail.outbox, [])
        self.assertEqual(self.statuses(), [('test_kind', EmailStatus.DEFERRED, 'daily_budget')])

    def test_provider_quota_error_is_recorded_not_raised(self):
        error = smtplib.SMTPDataError(550, b'You have reached your daily email sending quota')
        with patch(SEND, side_effect=error), self.assertLogs('common.email.backend', 'WARNING'):
            self.assertFalse(self.send('x@gmail.com'))

        [(kind, status, message)] = self.statuses()
        self.assertEqual(status, EmailStatus.FAILED)
        self.assertTrue(message.startswith('provider_quota: 550 You have reached'))
        self.assertEqual(self.quota_calls, [True])

    def test_other_transport_errors_are_recorded_and_raised(self):
        error = smtplib.SMTPRecipientsRefused(
            {'x@gmail.com': (550, b'Mailbox x@gmail.com unknown')}
        )
        with patch(SEND, side_effect=error), self.assertRaises(smtplib.SMTPRecipientsRefused):
            self.send('x@gmail.com')

        [(kind, status, message)] = self.statuses()
        self.assertEqual(status, EmailStatus.FAILED)
        self.assertEqual(message, '550 Mailbox ***@gmail.com unknown')
        self.assertNotIn('x@gmail.com', message)
        self.assertEqual(self.quota_calls, [])

    def test_unknown_priority_is_rejected(self):
        with self.assertRaises(ValueError):
            self.send('x@gmail.com', priority='urgent')


class QuotaErrorTests(SimpleTestCase):
    def test_quota_replies_are_recognised(self):
        self.assertTrue(is_quota_error(smtplib.SMTPDataError(550, b'daily email sending quota')))
        self.assertTrue(
            is_quota_error(smtplib.SMTPRecipientsRefused({'a@b.vn': (452, 'Quota exceeded')}))
        )

    def test_other_errors_are_not_quota(self):
        self.assertFalse(is_quota_error(smtplib.SMTPDataError(550, b'Mailbox unavailable')))
        self.assertFalse(is_quota_error(OSError('quota')))
        self.assertEqual(error_summary(OSError('timed out')), 'OSError: timed out')
