from unittest.mock import call, patch

import pytest
from celery.exceptions import Retry
from django.db import transaction
from django.utils import translation

from common.http.telegram import TelegramDeliveryError

from ..models import User
from ..services.oauth import resolve_user
from ..services.registration import register_account
from ..services.registration_telegram import send_registration_to_telegram
from ..tasks import notify_registration_telegram
from .factories import GOOGLE_PROFILE

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def telegram_settings(settings):
    settings.TELEGRAM_BOT_TOKEN = 'test-token'
    settings.TELEGRAM_FEEDBACK_CHAT_ID = '-10042'
    settings.ADMIN_FRONTEND_URL = 'https://procv.example/'
    settings.ADMIN_APP_BASE = '/quan-tri'


def test_candidate_registration_queues_only_after_commit(django_capture_on_commit_callbacks):
    with (
        patch.object(notify_registration_telegram, 'delay') as enqueue,
        django_capture_on_commit_callbacks(execute=True),
    ):
        user = register_account(
            email='candidate@example.com', password='Password@123', role=User.Role.CANDIDATE
        )
        enqueue.assert_not_called()

    enqueue.assert_called_once_with(user.pk)


def test_registration_rollback_discards_notice(django_capture_on_commit_callbacks):
    with (
        patch.object(notify_registration_telegram, 'delay') as enqueue,
        django_capture_on_commit_callbacks(execute=True),
        transaction.atomic(),
    ):
        user = register_account(
            email='candidate@example.com', password='Password@123', role=User.Role.CANDIDATE
        )
        transaction.set_rollback(True)

    assert not User.objects.filter(pk=user.pk).exists()
    enqueue.assert_not_called()


def test_oauth_queues_only_once_per_new_portal_account(django_capture_on_commit_callbacks):
    with (
        patch.object(notify_registration_telegram, 'delay') as enqueue,
        django_capture_on_commit_callbacks(execute=True),
    ):
        candidate = resolve_user('google', GOOGLE_PROFILE, 'main')
        employer = resolve_user('google', GOOGLE_PROFILE, 'employer')
        resolve_user('google', GOOGLE_PROFILE, 'main')
        resolve_user('google', GOOGLE_PROFILE, 'employer')

    assert enqueue.call_args_list == [call(candidate.pk), call(employer.pk)]


def test_oauth_link_to_existing_account_does_not_queue(django_capture_on_commit_callbacks):
    existing = User.objects.create_user(email=GOOGLE_PROFILE['email'], password='Password@123')
    with (
        patch.object(notify_registration_telegram, 'delay') as enqueue,
        django_capture_on_commit_callbacks(execute=True),
    ):
        assert resolve_user('google', GOOGLE_PROFILE, 'main') == existing

    enqueue.assert_not_called()


@pytest.mark.parametrize(
    ('role', 'title', 'path'),
    [
        (User.Role.CANDIDATE, 'Ứng viên mới đăng ký', 'tai-khoan'),
        (User.Role.EMPLOYER, 'Nhà tuyển dụng mới đăng ký', 'nha-tuyen-dung'),
    ],
)
def test_notice_uses_existing_group_and_admin_link(role, title, path):
    user = User.objects.create_user(email='private@example.com', role=role)
    with (
        patch('common.http.telegram.requests.post') as post,
        translation.override('vi'),
    ):
        post.return_value.status_code = 200
        post.return_value.json.return_value = {'result': True}
        assert notify_registration_telegram.run(user.pk) is True

    payload = post.call_args.kwargs['json']
    assert payload['chat_id'] == '-10042'
    assert payload['text'] == (
        f'<b>{title}</b>\n'
        f'<a href="https://procv.example/quan-tri/{path}/{user.public_id}">'
        f'Mã tài khoản {user.public_id}</a>'
    )


def test_missing_configuration_disables_delivery(settings, django_capture_on_commit_callbacks):
    settings.TELEGRAM_FEEDBACK_CHAT_ID = ''

    with (
        patch.object(notify_registration_telegram, 'delay') as enqueue,
        patch('common.http.telegram.requests.post') as post,
        django_capture_on_commit_callbacks(execute=True),
    ):
        user = register_account(
            email='candidate@example.com', password='Password@123', role=User.Role.CANDIDATE
        )
        assert send_registration_to_telegram(user.pk) is False

    enqueue.assert_not_called()
    post.assert_not_called()


def test_worker_retries_a_temporary_telegram_failure():
    user = User.objects.create_user(email='candidate@example.com')
    with (
        patch('common.http.telegram.requests.post') as post,
        patch.object(notify_registration_telegram, 'retry', side_effect=Retry()) as retry,
        pytest.raises(Retry),
    ):
        post.return_value.status_code = 429
        notify_registration_telegram.run(user.pk)

    assert retry.call_args.kwargs['countdown'] == 30
    assert isinstance(retry.call_args.kwargs['exc'], TelegramDeliveryError)
