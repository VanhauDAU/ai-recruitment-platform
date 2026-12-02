from django.core.management.base import BaseCommand, CommandError

from apps.accounts.services import verify_audit_chain


class Command(BaseCommand):
    help = 'Kiểm tra chuỗi băm của nhật ký quản trị; thoát mã lỗi nếu có dòng bị sửa/xóa lén.'

    def handle(self, *args, **options):
        result = verify_audit_chain()
        if result['broken']:
            shown = ', '.join(result['broken'][:20])
            raise CommandError(
                f'Chuỗi nhật ký bị phá ở {len(result["broken"])}/{result["checked"]} dòng: {shown}'
            )
        self.stdout.write(self.style.SUCCESS(f'Chuỗi nhật ký hợp lệ ({result["checked"]} dòng).'))
