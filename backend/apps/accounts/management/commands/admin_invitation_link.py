from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from apps.accounts.models import AdminInvitation
from apps.accounts.services.admin_invitation_mail import admin_invitation_link


class Command(BaseCommand):
    help = (
        'In link lời mời quản trị còn hiệu lực của một email (khi email chạy chế độ console '
        'hoặc người được mời không nhận được thư). Không tạo lời mời mới, không đổi token.'
    )

    def add_arguments(self, parser):
        parser.add_argument('email')

    def handle(self, *args, **options):
        invitation = (
            AdminInvitation.objects.select_related('user')
            .filter(
                user__email__iexact=options['email'],
                status=AdminInvitation.Status.PENDING,
                expires_at__gt=timezone.now(),
            )
            .order_by('-created_at')
            .first()
        )
        if invitation is None:
            raise CommandError('Không có lời mời đang chờ và còn hạn cho email này.')
        self.stdout.write(admin_invitation_link(invitation))
