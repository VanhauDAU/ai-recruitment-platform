"""Không có index đơn cột bị một index khác bắt đầu bằng đúng cột đó che.

Django tự tạo index cho mọi ForeignKey; khi đã có unique/index ghép bắt đầu bằng cột
đó thì index riêng chỉ tốn chi phí ghi. Đặt `db_index=False` cho ForeignKey, hoặc bỏ
`models.Index` đơn cột trùng. Bảng through tự sinh của ManyToMany (không chỉnh được
index) và bảng của Django contrib, simplejwt được bỏ qua.
"""

from django.apps import apps
from django.db import connection
from django.test import TestCase

REDUNDANT_INDEXES_SQL = """
SELECT a.indrelid::regclass::text, ic.relname
FROM pg_index a
JOIN pg_class ic ON ic.oid = a.indexrelid
JOIN pg_class t ON t.oid = a.indrelid
JOIN pg_namespace n ON n.oid = t.relnamespace AND n.nspname = 'public'
WHERE NOT a.indisunique AND NOT a.indisprimary AND a.indnatts = 1
  AND a.indpred IS NULL AND a.indexprs IS NULL
  AND ic.relname NOT LIKE '%%\\_like'
  AND EXISTS (
    SELECT 1 FROM pg_index b
    WHERE b.indrelid = a.indrelid AND b.indexrelid <> a.indexrelid
      AND b.indpred IS NULL AND b.indexprs IS NULL
      AND (b.indkey::text || ' ') LIKE (a.indkey::text || ' %%')
      AND split_part(b.indclass::text, ' ', 1) = a.indclass::text
  )
ORDER BY 1, 2
"""


class RedundantIndexTests(TestCase):
    def test_no_single_column_index_is_covered_by_another_index(self):
        skipped = {
            model._meta.db_table
            for model in apps.get_models(include_auto_created=True)
            if model._meta.auto_created
            or model._meta.app_label
            in {'auth', 'contenttypes', 'sessions', 'admin', 'token_blacklist'}
        }
        with connection.cursor() as cursor:
            cursor.execute(REDUNDANT_INDEXES_SQL)
            found = [
                f'{table}.{index}' for table, index in cursor.fetchall() if table not in skipped
            ]
        self.assertEqual(found, [], 'Index thừa: đặt db_index=False hoặc bỏ models.Index trùng.')
