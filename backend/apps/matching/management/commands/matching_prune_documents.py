"""Xóa hồ sơ trích xuất và vector không còn đọc lại được (ADR-0041).

Chạy sau `matching_backfill` mỗi khi đổi `MATCHING_MODEL_VERSION` hoặc `EXTRACTOR_VERSION`:

    docker compose exec backend python manage.py matching_prune_documents          # xem
    docker compose exec backend python manage.py matching_prune_documents --apply  # xóa

Sau khi xóa nhiều, chạy `VACUUM (FULL, ANALYZE) matching_matchchunk, matching_matchdocument`
để trả dung lượng cho ổ đĩa.
"""

from django.core.management.base import BaseCommand

from ...domain import EXTRACTOR_VERSION, model_version
from ...models import MatchDocument, jobs_for_profile
from ...selectors import latest_cv_versions
from ...services import prune_stale_documents, stale_document_summary


class Command(BaseCommand):
    help = 'Xóa tài liệu đối sánh của phiên bản cũ và bản đã bị thay (mặc định chỉ liệt kê).'

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true', help='Xóa thật.')

    def handle(self, *args, apply=False, **options):
        summary = stale_document_summary()
        for row in summary:
            self.stdout.write(
                f'{row["kind"]:4} {row["model_version"]:20} {row["extractor_version"]:12} '
                f'{row["documents"]:6} tài liệu {row["chunks"]:8} chunk'
            )
        if not summary:
            self.stdout.write('Không có tài liệu cũ.')
        self._warn_missing_backfill()
        if not apply or not summary:
            return
        deleted = prune_stale_documents()
        self.stdout.write(self.style.SUCCESS(f'Đã xóa {deleted} tài liệu.'))

    def _warn_missing_backfill(self):
        expected = {
            MatchDocument.Kind.JOB: jobs_for_profile().count(),
            MatchDocument.Kind.CV: latest_cv_versions().count(),
        }
        for kind, total in expected.items():
            # Tính cả bản trích xuất lỗi (CV scan…): nguồn đó đã được xử lý.
            current = MatchDocument.objects.filter(
                kind=kind,
                is_current=True,
                extractor_version=EXTRACTOR_VERSION,
                model_version=model_version(),
            ).count()
            if current < total:
                self.stdout.write(
                    self.style.WARNING(
                        f'Mới có {current}/{total} tài liệu {kind} của phiên bản đang chạy: '
                        'chạy matching_backfill trước.'
                    )
                )
