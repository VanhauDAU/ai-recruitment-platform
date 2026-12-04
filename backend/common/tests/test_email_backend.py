from django.core import mail
from django.test import SimpleTestCase, override_settings

from common.email import is_undeliverable_address, send_html_email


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
    def send(self, to):
        return send_html_email(subject='Chủ đề', text='Nội dung', html='<p>Nội dung</p>', to=to)

    def test_reserved_domain_is_skipped_without_reaching_the_outbox(self):
        with self.assertLogs('common.email.backend', 'INFO') as logs:
            self.assertFalse(self.send('x@demo.local'))

        self.assertEqual(mail.outbox, [])
        self.assertIn('@demo.local', logs.output[0])

    def test_routable_address_is_sent(self):
        self.assertTrue(self.send('x@gmail.com'))

        self.assertEqual([message.to for message in mail.outbox], [['x@gmail.com']])

    @override_settings(EMAIL_SKIP_RESERVED_DOMAINS=False)
    def test_switch_off_sends_to_reserved_domains(self):
        self.assertTrue(self.send('x@demo.local'))

        self.assertEqual(len(mail.outbox), 1)
