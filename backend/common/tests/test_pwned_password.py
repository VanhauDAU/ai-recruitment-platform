import hashlib
from unittest.mock import MagicMock, patch

import requests
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.test import SimpleTestCase, override_settings
from django.utils import translation

from common.auth.pwned_password import PwnedPasswordValidator, pwned_count

PASSWORD = 'correct horse battery staple'
DIGEST = hashlib.sha1(PASSWORD.encode(), usedforsecurity=False).hexdigest().upper()


def _range_response(*lines):
    response = MagicMock(text='\r\n'.join(lines))
    response.raise_for_status.return_value = None
    return response


def _get(response=None, error=None):
    return patch(
        'common.auth.pwned_password.requests.get',
        side_effect=error,
        return_value=response,
    )


@override_settings(PASSWORD_BREACH_CHECK_ENABLED=True)
class PwnedPasswordTests(SimpleTestCase):
    def test_sends_only_the_hash_prefix_with_padding_and_timeout(self):
        with _get(_range_response('0000000000000000000000000000000000A:3')) as get:
            pwned_count(PASSWORD)

        url = get.call_args.args[0]
        self.assertEqual(url, f'https://api.pwnedpasswords.com/range/{DIGEST[:5]}')
        self.assertNotIn(DIGEST[5:], url)
        self.assertNotIn(PASSWORD, url)
        self.assertEqual(get.call_args.kwargs['headers']['Add-Padding'], 'true')
        self.assertEqual(get.call_args.kwargs['timeout'], 2)

    def test_rejects_a_breached_password(self):
        response = _range_response(
            f'{DIGEST[5:].lower()}:42', '1111111111111111111111111111111111A:0'
        )
        with _get(response), self.assertRaises(ValidationError) as raised:
            validate_password(PASSWORD)

        self.assertIn('password_pwned', [error.code for error in raised.exception.error_list])

    def test_accepts_unknown_and_padding_only_matches(self):
        for line in ('1111111111111111111111111111111111A:9', f'{DIGEST[5:]}:0'):
            with self.subTest(line=line), _get(_range_response(line)):
                PwnedPasswordValidator().validate(PASSWORD)

    def test_network_errors_fail_open(self):
        for error in (requests.Timeout(), requests.ConnectionError(), requests.HTTPError()):
            with self.subTest(error=type(error).__name__), _get(error=error):
                self.assertIsNone(pwned_count(PASSWORD))
                PwnedPasswordValidator().validate(PASSWORD)

    @override_settings(PASSWORD_BREACH_CHECK_ENABLED=False)
    def test_disabled_flag_skips_the_network(self):
        with _get(error=AssertionError('không được gọi mạng')) as get:
            PwnedPasswordValidator().validate(PASSWORD)

        get.assert_not_called()

    def test_message_is_vietnamese_with_english_translation(self):
        with translation.override('vi'):
            self.assertIn('rò rỉ dữ liệu', str(PwnedPasswordValidator.message))
        with translation.override('en'):
            self.assertIn('data breach', str(PwnedPasswordValidator.message))
