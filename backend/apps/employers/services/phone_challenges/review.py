"""Admin duyệt yêu cầu xác minh SĐT NTD qua Telegram khi SMS OTP tắt (ADR-0040).

Bot gửi yêu cầu kèm hai nút vào chat quản trị; Telegram gọi webhook với callback
``pv:ok:<challenge>`` / ``pv:no:<challenge>``. Chỉ nút bấm trong đúng chat cấu hình mới
có hiệu lực; người bấm được ghi vào nhật ký quản trị dưới dạng ``telegram:<id>``.
"""

from __future__ import annotations

import logging
from html import escape

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.accounts.services import record_admin_action
from common.http.telegram import TelegramDeliveryError, call_telegram, send_telegram_message
from common.portal_paths import admin_app_path

from ...models import EmployerPhoneVerificationEvent, PhoneOtp
from .challenges import ADMIN_REJECTED_REASON, PhoneChallengeError, append_event
from .crypto import decrypt_payload, normalize_vietnamese_mobile
from .manual import verify_phone_by_admin

logger = logging.getLogger(__name__)

CALLBACK_PREFIX = 'pv'
APPROVE, REJECT = 'ok', 'no'
PURPOSE_LABELS = {
    PhoneOtp.Purpose.INITIAL_VERIFICATION: 'Xác minh lần đầu',
    PhoneOtp.Purpose.PHONE_CHANGE: 'Đổi số',
    PhoneOtp.Purpose.REVERIFY: 'Xác minh lại',
}
OUTCOME_TEXT = {
    'approved': '✅ Đã xác minh',
    'rejected': '❌ Đã từ chối',
    'already_verified': 'Yêu cầu này đã được xác minh trước đó.',
    'already_rejected': 'Yêu cầu này đã bị từ chối trước đó.',
    'superseded': 'NTD đã gửi yêu cầu mới, yêu cầu này không còn hiệu lực.',
    'expired': 'Yêu cầu đã hết hạn.',
    'unavailable': '⚠️ Không xác minh được: số đã thuộc NTD khác.',
    'missing': 'Không tìm thấy yêu cầu.',
}


def _local_phone(canonical_phone):
    return '0' + canonical_phone.removeprefix('+84')


def _challenge_phone(challenge):
    """Số chuẩn ``+84…``; rỗng khi dữ liệu đã bị job lưu trữ xóa (sau 30 ngày)."""
    if not challenge.destination_ciphertext:
        return ''
    return normalize_vietnamese_mobile(decrypt_payload(challenge.destination_ciphertext))


def _admin_profile_url(user):
    return settings.ADMIN_FRONTEND_URL.rstrip('/') + admin_app_path(
        f'/nha-tuyen-dung/{user.public_id}'
    )


def phone_review_message(challenge, *, outcome_line=''):
    """Nội dung HTML và bàn phím của tin Telegram; giá trị người dùng nhập đều được escape."""

    user = challenge.user
    recruiter = getattr(user, 'recruiter_profile', None)
    company = getattr(getattr(recruiter, 'company', None), 'company_name', '')
    phone = _challenge_phone(challenge)
    url = _admin_profile_url(user)
    lines = [
        '📱 <b>Yêu cầu xác minh số điện thoại NTD</b>',
        f'👤 {escape(user.full_name or "(chưa có tên)")} · {escape(user.email)}',
        f'🏢 {escape(company or "Chưa liên kết công ty")}',
        f'☎️ <code>{_local_phone(phone) if phone else "(đã xóa)"}</code> · {PURPOSE_LABELS.get(challenge.purpose, "")}',
        f'🕒 {timezone.localtime(challenge.created_at):%d/%m %H:%M}',
    ]
    if outcome_line:
        lines += ['', f'<b>{escape(outcome_line)}</b>']
        return '\n'.join(lines), None
    lines += ['', 'Gọi lại số này để xác nhận chủ tài khoản trước khi bấm Xác minh.', escape(url)]
    keyboard = [
        [
            {
                'text': '✅ Xác minh',
                'callback_data': f'{CALLBACK_PREFIX}:{APPROVE}:{challenge.public_id}',
            },
            {
                'text': '❌ Từ chối',
                'callback_data': f'{CALLBACK_PREFIX}:{REJECT}:{challenge.public_id}',
            },
        ]
    ]
    # Telegram từ chối nút URL trỏ về localhost/http (BUTTON_URL_INVALID) khi chạy dev.
    if url.startswith('https://'):
        keyboard.append([{'text': 'Mở hồ sơ NTD', 'url': url}])
    return '\n'.join(lines), {'inline_keyboard': keyboard}


def send_phone_review(challenge_public_id):
    """Gửi yêu cầu sang Telegram; ``TelegramDeliveryError`` để task thử lại."""

    challenge = (
        PhoneOtp.objects.select_related('user__recruiter_profile__company')
        .filter(public_id=challenge_public_id, channel=PhoneOtp.Channel.ADMIN_REVIEW)
        .first()
    )
    if (
        challenge is None
        or challenge.dispatch_status != PhoneOtp.DispatchStatus.QUEUED
        or challenge.invalidated_at is not None
    ):
        return None
    text, keyboard = phone_review_message(challenge)
    sent = send_telegram_message(
        settings.EMPLOYER_PHONE_REVIEW_TELEGRAM_CHAT_ID, text, reply_markup=keyboard
    )
    with transaction.atomic():
        challenge = PhoneOtp.objects.select_for_update().get(pk=challenge.pk)
        if challenge.dispatch_status != PhoneOtp.DispatchStatus.QUEUED:
            return challenge
        now = timezone.now()
        if sent:
            challenge.dispatch_status = PhoneOtp.DispatchStatus.SENT
            challenge.dispatched_at = now
            challenge.provider_message_id = (
                str(sent.get('message_id', '')) if isinstance(sent, dict) else ''
            )
            event, outcome = EmployerPhoneVerificationEvent.EventType.DISPATCH_SENT, 'sent'
        else:
            challenge.dispatch_status = PhoneOtp.DispatchStatus.FAILED
            challenge.dispatch_error_code = 'telegram_rejected'
            event, outcome = EmployerPhoneVerificationEvent.EventType.DISPATCH_FAILED, 'failed'
        challenge.save(
            update_fields=[
                'dispatch_status',
                'dispatched_at',
                'provider_message_id',
                'dispatch_error_code',
                'updated_at',
            ]
        )
        append_event(challenge, event, outcome=outcome, reason_code=challenge.dispatch_error_code)
    return challenge


def _invalidate(challenge, reason):
    challenge.invalidated_at = timezone.now()
    challenge.invalidation_reason = reason
    challenge.save(update_fields=['invalidated_at', 'invalidation_reason', 'updated_at'])
    append_event(
        challenge,
        EmployerPhoneVerificationEvent.EventType.CHALLENGE_INVALIDATED,
        outcome='invalidated',
        reason_code=reason,
    )


@transaction.atomic
def decide_phone_review(*, public_id, approve, actor_identifier):
    """Áp quyết định của admin; trả ``(outcome, challenge)`` để báo lại trên Telegram."""

    challenge = (
        PhoneOtp.objects.select_for_update(of=('self',))
        .select_related('user')
        .filter(public_id=public_id, channel=PhoneOtp.Channel.ADMIN_REVIEW)
        .first()
    )
    if challenge is None:
        return 'missing', None
    if challenge.verified_at is not None:
        return 'already_verified', challenge
    if challenge.invalidated_at is not None:
        rejected = challenge.invalidation_reason == ADMIN_REJECTED_REASON
        return ('already_rejected' if rejected else 'superseded'), challenge
    if challenge.expires_at <= timezone.now():
        return 'expired', challenge

    phone = _challenge_phone(challenge)
    if not approve:
        _invalidate(challenge, ADMIN_REJECTED_REASON)
        record_admin_action(
            actor=None,
            action='employer_phone_review_rejected',
            target_type='user',
            target_public_id=challenge.user.public_id,
            payload={'challenge_public_id': challenge.public_id, 'phone_last3': phone[-3:]},
            source='telegram',
            actor_identifier=actor_identifier,
        )
        return 'rejected', challenge
    try:
        verify_phone_by_admin(
            user=challenge.user,
            phone=phone,
            reason='Duyệt yêu cầu xác minh số điện thoại qua Telegram',
            actor_identifier=actor_identifier,
            source='telegram',
        )
    except PhoneChallengeError:
        _invalidate(challenge, 'phone_unavailable')
        return 'unavailable', challenge
    challenge.verified_at = timezone.now()
    challenge.dispatch_status = PhoneOtp.DispatchStatus.VERIFIED
    challenge.save(update_fields=['verified_at', 'dispatch_status', 'updated_at'])
    return 'approved', challenge


def _actor_identifier(sender):
    identifier = f'telegram:{sender.get("id", "")}'
    if sender.get('username'):
        identifier += f':@{sender["username"]}'
    return identifier[:255]


def _telegram(method, payload):
    try:
        call_telegram(method, payload)
    except TelegramDeliveryError:
        logger.warning(
            'Telegram call failed while answering a phone review.', extra={'method': method}
        )


def handle_telegram_update(update):
    """Xử lý một update webhook; bỏ qua mọi thứ không phải nút duyệt SĐT."""

    query = update.get('callback_query') if isinstance(update, dict) else None
    if not isinstance(query, dict):
        return
    prefix, _sep, rest = str(query.get('data') or '').partition(':')
    decision, _sep, public_id = rest.partition(':')
    if prefix != CALLBACK_PREFIX or decision not in {APPROVE, REJECT} or not public_id:
        return
    message = query.get('message') or {}
    chat_id = str((message.get('chat') or {}).get('id', ''))
    if not chat_id or chat_id != str(settings.EMPLOYER_PHONE_REVIEW_TELEGRAM_CHAT_ID):
        _telegram(
            'answerCallbackQuery', {'callback_query_id': query.get('id'), 'text': 'Không có quyền.'}
        )
        return
    sender = query.get('from') or {}
    outcome, challenge = decide_phone_review(
        public_id=public_id,
        approve=decision == APPROVE,
        actor_identifier=_actor_identifier(sender),
    )
    _telegram(
        'answerCallbackQuery', {'callback_query_id': query.get('id'), 'text': OUTCOME_TEXT[outcome]}
    )
    if challenge is None or not message.get('message_id'):
        return
    who = sender.get('username') or sender.get('first_name') or 'admin'
    outcome_line = f'{OUTCOME_TEXT[outcome]} · {who} · {timezone.localtime():%d/%m %H:%M}'
    text, _keyboard = phone_review_message(challenge, outcome_line=outcome_line)
    _telegram(
        'editMessageText',
        {
            'chat_id': chat_id,
            'message_id': message['message_id'],
            'text': text,
            'parse_mode': 'HTML',
            'disable_web_page_preview': True,
        },
    )
