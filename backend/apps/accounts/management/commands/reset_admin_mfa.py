from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import User
from apps.accounts.services import admin_mfa


class Command(BaseCommand):
    help = 'Đặt lại xác thực hai bước (TOTP) của một quản trị viên và thu hồi mọi phiên.'

    def add_arguments(self, parser):
        parser.add_argument('email')
        parser.add_argument('--reason', required=True)

    def handle(self, *args, **options):
        user = User.objects.filter(email__iexact=options['email'], role=User.Role.ADMIN).first()
        if user is None:
            raise CommandError(f'Không tìm thấy tài khoản admin: {options["email"]}.')
        admin_mfa.reset_admin_mfa(actor=None, user=user, reason=options['reason'])
        self.stdout.write(
            self.style.SUCCESS('Đã đặt lại TOTP; lần đăng nhập sau phải đăng ký lại.')
        )
