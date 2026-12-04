"""Layout chung của email: logo hiển thị được, chân thư liên hệ, escape đúng chỗ."""

from django.test import TestCase, override_settings

from ..models import SiteSetting
from ..selectors import email_brand_context, interpolate_html, render_message_email


def _set(key, value, value_type=SiteSetting.ValueType.TEXT):
    SiteSetting.objects.update_or_create(
        key=key, defaults={'value': value, 'value_type': value_type}
    )


@override_settings(FRONTEND_URL='https://procv.test')
class EmailLayoutTests(TestCase):
    def test_logo_falls_back_to_an_email_safe_png(self):
        _set('email_logo_url', '', SiteSetting.ValueType.IMAGE)
        _set('brand_logo_url', '/images/logo/logo-full.webp', SiteSetting.ValueType.IMAGE)
        self.assertEqual(
            email_brand_context()['logo_url'], 'https://procv.test/images/logo/logo-email.png'
        )

        _set('brand_logo_url', 'https://cdn.test/logo.png?v=2', SiteSetting.ValueType.IMAGE)
        self.assertEqual(email_brand_context()['logo_url'], 'https://cdn.test/logo.png?v=2')

        _set('email_logo_url', 'https://cdn.test/email.jpg', SiteSetting.ValueType.IMAGE)
        self.assertEqual(email_brand_context()['logo_url'], 'https://cdn.test/email.jpg')

    def test_message_has_brand_header_footer_and_escapes_values(self):
        _set('hotline', '1900 1234')
        _set('support_email', 'hotro@procv.test', SiteSetting.ValueType.EMAIL)
        _set('contact_address', '1 Lê Duẩn, Đà Nẵng', SiteSetting.ValueType.TEXTAREA)
        link = 'https://procv.test/xac-thuc?token=a&portal=b'

        text, html = render_message_email(
            f'Mở liên kết: {link}',
            title='Tiêu đề',
            header_label='Tài khoản Ứng viên',
            greeting=interpolate_html('Xin chào <strong>%(name)s</strong>,', {'name': '<b>A</b>'}),
            details=[('Email', 'a@procv.test')],
            action_url=link,
            action_label='Xác thực',
        )

        self.assertIn('logo-email.png', html)
        self.assertIn('Tài khoản Ứng viên', html)
        self.assertIn('<strong>&lt;b&gt;A&lt;/b&gt;</strong>', html)
        self.assertIn('href="https://procv.test/xac-thuc?token=a&amp;portal=b"', html)
        for value in ('1900 1234', 'hotro@procv.test', '1 Lê Duẩn, Đà Nẵng', 'Đội ngũ ProCV'):
            self.assertIn(value, html)
        # Bản chữ thuần giữ nguyên "&" để link bấm được, kèm chữ ký liên hệ.
        self.assertIn(link, text)
        self.assertNotIn('&amp;', text)
        self.assertIn('Hotline: 1900 1234', text)
