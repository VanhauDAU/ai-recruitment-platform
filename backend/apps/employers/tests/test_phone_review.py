"""Xác minh SĐT NTD do admin duyệt qua Telegram khi SMS OTP tắt (ADR-0040)."""

from datetime import timedelta
from io import StringIO
from unittest.mock import patch

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import AdminAccessAuditLog

from ..models import PhoneOtp
from ..services.phone_challenges import phone_verification_mode, send_phone_review
from .factories import make_recruiter

REVIEW_SETTINGS = {
    'EMPLOYER_SMS_OTP_ENABLED': False,
    'TELEGRAM_BOT_TOKEN': '123:abc',
    'EMPLOYER_PHONE_REVIEW_TELEGRAM_CHAT_ID': '777',
    'TELEGRAM_WEBHOOK_SECRET': 'hook-secret',
    'ADMIN_FRONTEND_URL': 'https://quantri.procv.site',
    'IS_PRODUCTION': False,
}
REVIEW = 'apps.employers.services.phone_challenges.review'
SEND_TASK = 'apps.employers.services.phone_challenges.challenges.current_app.send_task'


class PhoneVerificationModeTests(TestCase):
    def test_mode_follows_sms_switch_then_telegram_configuration(self):
        with override_settings(**{**REVIEW_SETTINGS, 'EMPLOYER_SMS_OTP_ENABLED': True}):
            self.assertEqual(phone_verification_mode(), 'sms')
        with override_settings(**REVIEW_SETTINGS):
            self.assertEqual(phone_verification_mode(), 'admin_review')
        with override_settings(**{**REVIEW_SETTINGS, 'EMPLOYER_PHONE_REVIEW_TELEGRAM_CHAT_ID': ''}):
            self.assertEqual(phone_verification_mode(), 'unavailable')


@override_settings(**REVIEW_SETTINGS)
class PhoneReviewFlowTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user, self.recruiter = make_recruiter(phone_verified=False)
        self.client.force_authenticate(self.user)

    def start(self, phone='0912345678'):
        with (
            patch(SEND_TASK) as send_task,
            self.captureOnCommitCallbacks(execute=True),
        ):
            response = self.client.post(reverse('employer-phone-send-otp'), {'phone': phone})
        self.assertEqual(response.status_code, status.HTTP_202_ACCEPTED, response.data)
        send_task.assert_called_once_with(
            'apps.employers.tasks.phone_review.send_employer_phone_review',
            args=[response.data['public_id']],
        )
        return PhoneOtp.objects.get(public_id=response.data['public_id'])

    def deliver(self, challenge):
        with patch(f'{REVIEW}.send_telegram_message', return_value={'message_id': 42}) as send:
            send_phone_review(challenge.public_id)
        challenge.refresh_from_db()
        return send

    def press(self, challenge, decision='ok', *, chat_id='777', secret='hook-secret'):
        update = {
            'callback_query': {
                'id': 'cb1',
                'from': {'id': 111, 'username': 'hau'},
                'data': f'pv:{decision}:{challenge.public_id}',
                'message': {'message_id': 42, 'chat': {'id': int(chat_id)}},
            }
        }
        with patch(f'{REVIEW}.call_telegram') as telegram:
            response = self.client.post(
                reverse('telegram-phone-review-webhook'),
                update,
                format='json',
                HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN=secret,
            )
        challenge.refresh_from_db()
        self.recruiter.refresh_from_db()
        return response, telegram

    def test_profile_tells_the_page_to_ask_an_admin(self):
        response = self.client.get(reverse('employer-me'))
        self.assertEqual(response.data['phone_verification_mode'], 'admin_review')

    def test_request_goes_to_telegram_with_the_number_and_two_buttons(self):
        challenge = self.start()
        self.assertEqual(challenge.channel, PhoneOtp.Channel.ADMIN_REVIEW)
        self.assertEqual((challenge.otp_ciphertext, challenge.code_hash), ('', ''))
        self.assertGreater(challenge.expires_at, timezone.now() + timedelta(hours=23))

        send = self.deliver(challenge)

        chat_id, text = send.call_args.args
        keyboard = send.call_args.kwargs['reply_markup']['inline_keyboard']
        self.assertEqual(chat_id, '777')
        self.assertIn('<code>0912345678</code>', text)
        self.assertIn(self.user.email, text)
        self.assertEqual(
            [button['callback_data'] for button in keyboard[0]],
            [f'pv:ok:{challenge.public_id}', f'pv:no:{challenge.public_id}'],
        )
        self.assertTrue(keyboard[1][0]['url'].startswith('https://quantri.procv.site'))
        self.assertEqual(challenge.dispatch_status, PhoneOtp.DispatchStatus.SENT)
        self.assertEqual(challenge.provider_message_id, '42')
        status_response = self.client.get(
            reverse('employer-phone-challenge', args=[challenge.public_id])
        )
        self.assertEqual(status_response.data['channel'], 'admin_review')
        self.assertFalse(status_response.data['can_verify'])

    def test_approve_button_verifies_the_phone_and_edits_the_message(self):
        challenge = self.start()
        self.deliver(challenge)

        response, telegram = self.press(challenge)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.recruiter.verified_phone, '+84912345678')
        self.assertEqual(challenge.dispatch_status, PhoneOtp.DispatchStatus.VERIFIED)
        audit = AdminAccessAuditLog.objects.get(action='employer_phone_verified_by_admin')
        self.assertEqual((audit.source, audit.actor_identifier), ('telegram', 'telegram:111:@hau'))
        methods = [call.args[0] for call in telegram.call_args_list]
        self.assertEqual(methods, ['answerCallbackQuery', 'editMessageText'])
        self.assertIn('Đã xác minh', telegram.call_args_list[1].args[1]['text'])

        again, _telegram = self.press(challenge)
        self.assertEqual(again.status_code, 200)
        self.assertEqual(
            AdminAccessAuditLog.objects.filter(action='employer_phone_verified_by_admin').count(), 1
        )

    def test_reject_button_lets_the_recruiter_try_again(self):
        challenge = self.start()
        self.press(challenge, 'no')

        self.assertIsNone(self.recruiter.phone_verified_at)
        snapshot = self.client.get(
            reverse('employer-phone-challenge', args=[challenge.public_id])
        ).data
        self.assertEqual((snapshot['status'], snapshot['can_retry']), ('rejected', True))
        self.assertTrue(
            AdminAccessAuditLog.objects.filter(action='employer_phone_review_rejected').exists()
        )

    def test_buttons_from_another_chat_or_without_the_secret_change_nothing(self):
        challenge = self.start()

        forbidden, _telegram = self.press(challenge, secret='wrong')
        self.assertEqual(forbidden.status_code, 403)
        other_chat, telegram = self.press(challenge, chat_id='999')
        self.assertEqual(other_chat.status_code, 200)
        self.assertEqual(telegram.call_args.args[0], 'answerCallbackQuery')
        self.assertIsNone(self.recruiter.phone_verified_at)
        with override_settings(TELEGRAM_WEBHOOK_SECRET=''):
            disabled, _telegram = self.press(challenge)
        self.assertEqual(disabled.status_code, 404)
        self.assertIsNone(self.recruiter.phone_verified_at)

    def test_expired_or_taken_numbers_are_not_verified(self):
        challenge = self.start()
        PhoneOtp.objects.filter(pk=challenge.pk).update(expires_at=timezone.now())
        self.press(challenge)
        self.assertIsNone(self.recruiter.phone_verified_at)

        cache.clear()
        PhoneOtp.objects.filter(pk=challenge.pk).update(
            created_at=timezone.now() - timedelta(minutes=5)
        )
        fresh = self.start('0987654321')
        _other_user, other = make_recruiter('khac@example.com', phone_verified=False)
        other.verified_phone = '+84987654321'
        other.phone_verified_at = timezone.now()
        other.save()
        self.press(fresh)
        self.assertIsNone(self.recruiter.phone_verified_at)
        self.assertEqual(fresh.invalidation_reason, 'phone_unavailable')

    def test_code_endpoint_refuses_an_admin_review_request(self):
        challenge = self.start()
        response = self.client.post(
            reverse('employer-phone-verify'),
            {'challenge_id': challenge.public_id, 'code': '123456'},
        )
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(response.data['code'], 'PHONE_CHALLENGE_NOT_READY')


@override_settings(**{**REVIEW_SETTINGS, 'FRONTEND_URL': 'https://procv.site'})
class SetTelegramWebhookCommandTests(TestCase):
    def test_registers_the_webhook_with_the_secret_and_callback_updates_only(self):
        with patch(
            'apps.employers.management.commands.set_telegram_webhook.call_telegram',
            side_effect=[True, {'url': 'https://procv.site/x', 'pending_update_count': 0}],
        ) as telegram:
            call_command('set_telegram_webhook', stdout=StringIO())

        method, payload = telegram.call_args_list[0].args
        self.assertEqual(method, 'setWebhook')
        self.assertEqual(
            payload['url'], 'https://procv.site/api/public/webhooks/telegram/phone-review/'
        )
        self.assertEqual(payload['secret_token'], 'hook-secret')
        self.assertEqual(payload['allowed_updates'], ['callback_query'])
