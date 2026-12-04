"""Mọi `Meta.indexes`/`Meta.constraints` có tên đều tồn tại trong DB sau migrate.

`AlterField(db_index=False)` trên ForeignKey làm Django xóa mọi index btree đơn cột trên cột
đó, kể cả partial unique constraint khai ở `Meta.constraints` (migration vẫn coi là còn).
Gặp lỗi này thì bọc `AlterField` bằng `RemoveConstraint`/`AddConstraint` trong migration.
"""

from django.apps import apps
from django.db import connection
from django.test import TestCase


class DeclaredIndexesExistTests(TestCase):
    def test_every_named_index_and_constraint_exists(self):
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT indexname FROM pg_indexes WHERE schemaname = 'public' "
                'UNION SELECT conname FROM pg_constraint'
            )
            existing = {name for (name,) in cursor.fetchall()}
        missing = [
            f'{model._meta.label}.{item.name}'
            for model in apps.get_models()
            if model._meta.managed and not model._meta.proxy
            for item in [*model._meta.indexes, *model._meta.constraints]
            if item.name and item.name not in existing
        ]
        self.assertEqual(missing, [], 'Index/constraint khai trong model nhưng không có trong DB.')
