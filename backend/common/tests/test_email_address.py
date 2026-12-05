"""Lọc email người nhận trước khi gửi (link chấm, người chấm vòng phỏng vấn)."""

from django.core.exceptions import ValidationError
from django.test import SimpleTestCase

from common.email.address import clean_recipient_email, suggested_domain


class CleanRecipientEmailTests(SimpleTestCase):
    def test_well_formed_addresses_pass_lowercased(self):
        for raw, clean in (
            (' Sep.C@Partner.VN ', 'sep.c@partner.vn'),
            ('a@mail.com', 'a@mail.com'),
            ('hr+tuyen-dung@cong-ty.com.vn', 'hr+tuyen-dung@cong-ty.com.vn'),
        ):
            self.assertEqual(clean_recipient_email(raw), clean)

    def test_malformed_addresses_are_refused(self):
        for raw in (
            '',
            'sep',
            'sep@',
            'sep@partner',
            '.sep@partner.vn',
            'sep.@partner.vn',
            'sep..c@partner.vn',
            'sep@-partner.vn',
            'sep@partner.v',
            'sep@partner.123',
            'a' * 65 + '@partner.vn',
        ):
            with self.assertRaises(ValidationError, msg=raw):
                clean_recipient_email(raw)

    def test_typo_of_a_common_domain_suggests_the_right_one(self):
        for raw, hint in (
            ('lan@gmial.com', 'lan@gmail.com'),
            ('lan@gmail.con', 'lan@gmail.com'),
            ('lan@yaho.com', 'lan@yahoo.com'),
        ):
            with self.assertRaises(ValidationError) as caught:
                clean_recipient_email(raw)
            self.assertIn(hint, caught.exception.messages[0])

    def test_real_domains_close_to_common_ones_are_not_flagged(self):
        for domain in ('mail.com', 'me.com', 'msn.com', 'live.com.vn', 'partner.vn'):
            self.assertEqual(suggested_domain(domain), '', domain)
