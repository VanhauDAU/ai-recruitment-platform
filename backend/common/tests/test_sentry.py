import json
from io import BytesIO

import sentry_sdk
from django.core.handlers.wsgi import WSGIHandler
from django.test import SimpleTestCase, override_settings
from django.urls import path
from sentry_sdk.transport import Transport

from common.sentry import scrub_event, scrub_span

# Giá trị nằm ở đây, xa view, để source context của frame không chứa chúng.
VIEW_LOCALS = {
    'password': 'pw-hunter2',
    'otp': 'otp-secret-9f3',
    'email': 'ung.vien@example.com',
}
SECRETS = (
    *VIEW_LOCALS.values(),
    'refresh-cookie',
    'bearer-abc',
    'csrf-xyz',
    'reset-token-qs',
    '203.0.113.9',
)


def _failing_view(request):
    password = VIEW_LOCALS['password']
    otp_code = VIEW_LOCALS['otp']
    candidate_email = VIEW_LOCALS['email']
    job_title = 'Backend Developer'
    raise RuntimeError(f'{job_title} {len(password + otp_code + candidate_email)}')


urlpatterns = [path('boom/', _failing_view)]


class _CapturingTransport(Transport):
    def __init__(self):
        super().__init__()
        self.items = []

    def capture_envelope(self, envelope):
        self.items.extend(envelope.items)


class ScrubEventTests(SimpleTestCase):
    def test_removes_user_body_cookies_query_and_sensitive_headers(self):
        event = scrub_event(
            {
                'user': {'id': '7', 'email': 'a@b.c', 'ip_address': '1.2.3.4'},
                'request': {
                    'url': 'https://procv.site/api/auth/reset/?token=abc',
                    'data': {'password': 'secret'},
                    'cookies': {'refresh': 'token'},
                    'query_string': 'token=abc',
                    'headers': {
                        'Authorization': 'Bearer abc',
                        'Cookie': 'a=b',
                        'X-CSRFToken': 'csrf',
                        'X-Forwarded-For': '1.2.3.4',
                        'X-Real-Ip': '1.2.3.4',
                        'User-Agent': 'Mozilla',
                    },
                },
            }
        )

        self.assertNotIn('user', event)
        request = event['request']
        self.assertNotIn('data', request)
        self.assertNotIn('cookies', request)
        self.assertEqual(request['query_string'], '[Filtered]')
        self.assertEqual(request['url'], 'https://procv.site/api/auth/reset/')
        self.assertEqual(
            request['headers'],
            {
                'Authorization': '[Filtered]',
                'Cookie': '[Filtered]',
                'X-CSRFToken': '[Filtered]',
                'X-Forwarded-For': '[Filtered]',
                'X-Real-Ip': '[Filtered]',
                'User-Agent': 'Mozilla',
            },
        )

    def test_event_without_request_is_returned_unchanged(self):
        event = {'message': 'boom'}
        self.assertIs(scrub_event(event), event)


class ScrubSpanTests(SimpleTestCase):
    def test_filters_headers_query_url_and_identity_attributes(self):
        span = scrub_span(
            {
                'name': 'GET /api/jobs/',
                'attributes': {
                    'http.request.method': 'GET',
                    'http.request.header.authorization': ['Bearer abc'],
                    'http.request.header.cookie': ['a=b'],
                    'http.request.header.x-forwarded-for': ['1.2.3.4'],
                    'http.request.header.user-agent': ['Mozilla'],
                    'http.query': 'token=abc',
                    'url.query': 'code=oauth',
                    'url.full': 'https://procv.site/api/jobs/?token=abc#x',
                    'client.address': '1.2.3.4',
                    'user.email': 'a@b.c',
                    'user.ip_address': '1.2.3.4',
                },
            }
        )

        self.assertEqual(
            span['attributes'],
            {
                'http.request.method': 'GET',
                'http.request.header.authorization': ['[Filtered]'],
                'http.request.header.cookie': ['[Filtered]'],
                'http.request.header.x-forwarded-for': ['[Filtered]'],
                'http.request.header.user-agent': ['Mozilla'],
                'http.query': '[Filtered]',
                'url.query': '[Filtered]',
                'url.full': 'https://procv.site/api/jobs/',
            },
        )

    def test_span_without_attributes_is_returned_unchanged(self):
        span = {'name': 'db'}
        self.assertIs(scrub_span(span), span)


@override_settings(ROOT_URLCONF=__name__, MIDDLEWARE=[], ALLOWED_HOSTS=['procv.test'])
class SentrySdkPrivacyTests(SimpleTestCase):
    """Chạy request thật qua SDK để bắt lỗi khi sentry-sdk đổi mặc định."""

    def setUp(self):
        from common.sentry import init_sentry

        self.transport = _CapturingTransport()
        init_sentry(
            dsn='https://public@sentry.invalid/1',
            environment='test',
            release='',
            traces_sample_rate=1.0,
            transport=self.transport,
        )
        self.addCleanup(sentry_sdk.get_global_scope().set_client, None)
        self.addCleanup(sentry_sdk.get_client().close)

    def _post_failing_request(self):
        body = json.dumps(VIEW_LOCALS).encode()
        environ = {
            'REQUEST_METHOD': 'POST',
            'PATH_INFO': '/boom/',
            'QUERY_STRING': 'token=reset-token-qs',
            'SERVER_NAME': 'procv.test',
            'SERVER_PORT': '443',
            'REMOTE_ADDR': '203.0.113.9',
            'CONTENT_TYPE': 'application/json',
            'CONTENT_LENGTH': str(len(body)),
            'HTTP_HOST': 'procv.test',
            'HTTP_AUTHORIZATION': 'Bearer bearer-abc',
            'HTTP_COOKIE': 'refresh=refresh-cookie',
            'HTTP_X_CSRFTOKEN': 'csrf-xyz',
            'HTTP_X_FORWARDED_FOR': '203.0.113.9',
            'HTTP_USER_AGENT': 'Mozilla/5.0',
            'wsgi.url_scheme': 'https',
            'wsgi.input': BytesIO(body),
            'wsgi.errors': BytesIO(),
        }
        with self.assertLogs('django.request', 'ERROR'):
            response = WSGIHandler()(environ, lambda status, headers, exc_info=None: None)
        b''.join(response)
        response.close()
        sentry_sdk.flush()

    def test_error_event_and_spans_carry_no_personal_data(self):
        self._post_failing_request()

        events = [
            json.loads(item.get_bytes()) for item in self.transport.items if item.type == 'event'
        ]
        spans = [
            span
            for item in self.transport.items
            if item.type == 'span'
            for span in json.loads(item.get_bytes())['items']
        ]
        self.assertEqual(len(events), 1)
        self.assertTrue(spans)

        sent = b''.join(item.get_bytes() for item in self.transport.items).decode()
        for secret in SECRETS:
            self.assertNotIn(secret, sent)

        event = events[0]
        self.assertNotIn('user', event)
        request = event['request']
        self.assertNotIn('data', request)
        self.assertNotIn('cookies', request)
        self.assertNotIn('query_string', request)
        self.assertNotIn('REMOTE_ADDR', request.get('env', {}))
        self.assertEqual(request['headers']['Authorization'], '[Filtered]')
        self.assertEqual(request['headers']['User-Agent'], 'Mozilla/5.0')

        frame_vars = next(
            frame['vars']
            for frame in event['exception']['values'][-1]['stacktrace']['frames']
            if frame['function'] == '_failing_view'
        )
        for name in ('request', 'password', 'otp_code', 'candidate_email'):
            self.assertIn('[Filtered]', frame_vars[name])
        self.assertIn('Backend Developer', frame_vars['job_title'])

        server_span = next(span for span in spans if span.get('is_segment'))
        attributes = server_span['attributes']
        self.assertEqual(attributes['http.request.header.authorization']['value'], ['[Filtered]'])
        self.assertNotIn('client.address', attributes)
        self.assertEqual(attributes['url.full']['value'], 'https://procv.test/boom/')
