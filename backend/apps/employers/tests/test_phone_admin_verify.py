from io import StringIO

from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import translation
from rest_framework.test import APIClient

from apps.accounts.models import AdminAccessAuditLog, User
from apps.accounts.tests.factories import make_admin

from ..models import EmployerPhoneVerificationEvent, PhoneOtp
from .factories import make_recruiter


def run(email, *, phone='0912345678', reason='Gọi xác nhận với chủ tài khoản', **extra):
    out = StringIO()
    call_command(
        'verify_employer_phone',
        email,
        phone=phone,
        reason=reason,
        no_input=True,
        stdout=out,
        **extra,
    )
    return out.getvalue()


class VerifyEmployerPhoneCommandTests(TestCase):
    def setUp(self):
        # call_command không tự đặt ngôn ngữ: test chạy trước để lại 'en' thì thông báo
        # lỗi ra tiếng Anh (fail theo thứ tự shard trên CI).
        self.enterContext(translation.override('vi'))
        self.user, self.recruiter = make_recruiter('ntd@example.com', phone_verified=False)
        self.admin = User.objects.create_user(
            email='admin@example.com', password='Password@123', role=User.Role.ADMIN
        )

    def test_marks_phone_verified_through_the_shared_rule(self):
        output = run('ntd@example.com', actor_email='admin@example.com')

        self.recruiter.refresh_from_db()
        self.user.refresh_from_db()
        self.assertTrue(self.recruiter.has_verified_phone)
        self.assertEqual(self.recruiter.verified_phone, '+84912345678')
        self.assertEqual(self.user.phone, '+84912345678')
        self.assertIn('...678', output)

        event = EmployerPhoneVerificationEvent.objects.get(user=self.user)
        self.assertEqual(event.event_type, EmployerPhoneVerificationEvent.EventType.VERIFIED)
        self.assertEqual(event.purpose, PhoneOtp.Purpose.INITIAL_VERIFICATION)
        self.assertEqual(event.reason_code, 'admin_attested')

        audit = AdminAccessAuditLog.objects.get(action='employer_phone_verified_by_admin')
        self.assertEqual(audit.actor, self.admin)
        self.assertEqual(audit.target_public_id, self.recruiter.public_id)
        self.assertEqual(audit.payload['phone_last3'], '678')
        self.assertNotIn('0912345678', str(audit.payload))

    def test_records_cli_identity_without_actor(self):
        run('ntd@example.com')

        audit = AdminAccessAuditLog.objects.get(action='employer_phone_verified_by_admin')
        self.assertIsNone(audit.actor)
        self.assertTrue(audit.actor_identifier.startswith('cli:'))

    @override_settings(EMPLOYER_SMS_OTP_ENABLED=True)
    def test_works_while_sms_is_live_for_recruiters_who_get_no_code(self):
        run('ntd@example.com')
        self.recruiter.refresh_from_db()
        self.assertTrue(self.recruiter.has_verified_phone)
        audit = AdminAccessAuditLog.objects.get(action='employer_phone_verified_by_admin')
        self.assertEqual(audit.source, 'management_command')

    def test_refuses_a_number_another_recruiter_verified(self):
        other_user, other = make_recruiter('khac@example.com')
        with self.assertRaisesMessage(CommandError, 'nhà tuyển dụng khác'):
            run('ntd@example.com', phone=other.verified_phone)
        self.recruiter.refresh_from_db()
        self.assertIsNone(self.recruiter.phone_verified_at)
        self.assertFalse(AdminAccessAuditLog.objects.exists())

    def test_rejects_invalid_number_and_non_employer(self):
        with self.assertRaises(CommandError):
            run('ntd@example.com', phone='12345')
        with self.assertRaisesMessage(CommandError, 'Không tìm thấy tài khoản nhà tuyển dụng'):
            run('admin@example.com')


@override_settings(EMPLOYER_SMS_OTP_ENABLED=True)
class AdminVerifyEmployerPhoneApiTests(TestCase):
    """Nút "Xác minh số điện thoại" ở chi tiết tài khoản NTD (cổng quản trị)."""

    def setUp(self):
        self.user, self.recruiter = make_recruiter('ntd@example.com', phone_verified=False)
        self.admin = make_admin('admin-phone@example.com')
        self.client = APIClient()
        self.client.force_authenticate(self.admin)

    def post(self, account, **payload):
        return self.client.post(
            reverse('admin-account-verify-phone', kwargs={'public_id': account.public_id}),
            {'phone': '0912345678', 'reason': 'Đã gọi xác nhận với chủ tài khoản', **payload},
            format='json',
        )

    def test_admin_verifies_the_phone_while_sms_is_on(self):
        response = self.post(self.user)

        self.assertEqual(response.status_code, 200, response.data)
        self.recruiter.refresh_from_db()
        self.assertEqual(self.recruiter.verified_phone, '+84912345678')
        audit = AdminAccessAuditLog.objects.get(action='employer_phone_verified_by_admin')
        self.assertEqual((audit.actor, audit.source), (self.admin, 'api'))

    def test_rejects_a_taken_number_a_missing_reason_and_a_non_employer(self):
        _other_user, other = make_recruiter('khac@example.com')
        taken = self.post(self.user, phone=other.verified_phone)
        self.assertEqual(taken.status_code, 400)
        self.assertEqual(taken.data['code'], 'PHONE_UNAVAILABLE')

        self.assertEqual(self.post(self.user, reason='').status_code, 400)
        self.assertEqual(self.post(self.user, phone='12345').status_code, 400)

        candidate = User.objects.create_user(
            'uv@example.com', 'Password@123', role=User.Role.CANDIDATE
        )
        not_employer = self.post(candidate)
        self.assertEqual(not_employer.status_code, 400)
        self.assertEqual(not_employer.data['code'], 'PHONE_NOT_EMPLOYER')
        self.recruiter.refresh_from_db()
        self.assertIsNone(self.recruiter.phone_verified_at)

    def test_only_admins_can_call_it(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.post(self.user).status_code, 403)
