from django.apps import AppConfig


class SitecontentConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.sitecontent'
    verbose_name = 'Cấu hình & nội dung site'

    def ready(self):
        from common.email import DeliveryHooks, register_delivery_hooks

        from .selectors import admit_email
        from .services import provider_quota_exhausted, record_email_delivery
        from .signals import receivers  # noqa: F401

        # Mọi email đi qua common.email.send_html_email: ngân sách + nhật ký + cảnh báo hạn mức.
        register_delivery_hooks(
            DeliveryHooks(
                admit=admit_email,
                record=record_email_delivery,
                quota_exhausted=provider_quota_exhausted,
            )
        )
