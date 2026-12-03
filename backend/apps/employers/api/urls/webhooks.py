from django.urls import path

from ..views.telegram_review import TelegramPhoneReviewWebhookView

urlpatterns = [
    path(
        'telegram/phone-review/',
        TelegramPhoneReviewWebhookView.as_view(),
        name='telegram-phone-review-webhook',
    ),
]
