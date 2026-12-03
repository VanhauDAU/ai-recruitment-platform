from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.urls import reverse

from common.http.telegram import TelegramDeliveryError, call_telegram


class Command(BaseCommand):
    help = (
        'Đăng ký webhook Telegram cho nút duyệt xác minh SĐT NTD (ADR-0040). '
        'Mặc định dùng FRONTEND_URL + đường dẫn webhook; --delete để gỡ.'
    )

    def add_arguments(self, parser):
        parser.add_argument('--url', help='URL HTTPS công khai của webhook')
        parser.add_argument('--delete', action='store_true', help='Gỡ webhook hiện tại')

    def handle(self, *args, **options):
        if not settings.TELEGRAM_BOT_TOKEN:
            raise CommandError('TELEGRAM_BOT_TOKEN chưa đặt.')
        try:
            if options['delete']:
                result = call_telegram('deleteWebhook', {'drop_pending_updates': True})
            else:
                if not settings.TELEGRAM_WEBHOOK_SECRET:
                    raise CommandError('TELEGRAM_WEBHOOK_SECRET chưa đặt.')
                url = options['url'] or (
                    settings.FRONTEND_URL.rstrip('/') + reverse('telegram-phone-review-webhook')
                )
                if not url.startswith('https://'):
                    raise CommandError(f'Telegram chỉ nhận webhook HTTPS: {url}')
                result = call_telegram(
                    'setWebhook',
                    {
                        'url': url,
                        'secret_token': settings.TELEGRAM_WEBHOOK_SECRET,
                        'allowed_updates': ['callback_query'],
                        'drop_pending_updates': True,
                    },
                )
            info = call_telegram('getWebhookInfo', {})
        except TelegramDeliveryError as error:
            raise CommandError(f'Không gọi được Telegram: {error}') from error
        if result is None:
            raise CommandError('Telegram từ chối yêu cầu (kiểm tra token/URL).')
        info = info if isinstance(info, dict) else {}
        self.stdout.write(
            self.style.SUCCESS(
                f'Webhook: {info.get("url") or "(không có)"} · chờ xử lý: '
                f'{info.get("pending_update_count", 0)} · lỗi cuối: '
                f'{info.get("last_error_message", "")}'
            )
        )
