import json
import logging
import sys
from unittest import TestCase

from common.log_format import JsonLineFormatter


class JsonLineFormatterTests(TestCase):
    def test_one_json_line_with_traceback(self):
        try:
            raise ValueError('hỏng')
        except ValueError:
            record = logging.LogRecord(
                'apps.demo', logging.ERROR, __file__, 1, 'Lỗi %s', ('x',), sys.exc_info()
            )

        line = JsonLineFormatter().format(record)

        self.assertNotIn('\n', line)
        payload = json.loads(line)
        self.assertEqual(payload['level'], 'ERROR')
        self.assertEqual(payload['logger'], 'apps.demo')
        self.assertEqual(payload['message'], 'Lỗi x')
        self.assertIn('ValueError: hỏng', payload['exc_info'])
