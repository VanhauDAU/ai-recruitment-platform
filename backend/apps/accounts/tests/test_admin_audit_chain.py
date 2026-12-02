"""Nhật ký quản trị: chuỗi băm, bất biến, bộ lọc mới, xuất CSV và hạn lưu."""

from datetime import timedelta

from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import AdminAccessAuditLog
from apps.accounts.services import record_admin_action, verify_audit_chain
from apps.accounts.services.retention import purge_expired_admin_audit_logs
from apps.accounts.tests.factories import make_admin


def _record(actor, action='site_setting_update', **payload):
    return record_admin_action(
        actor=actor,
        action=action,
        target_type='site_setting',
        target_public_id='k',
        payload=payload,
    )


class AuditChainTests(TestCase):
    def setUp(self):
        self.admin = make_admin('root@example.com', superuser=True)

    def test_rows_are_linked_and_chain_verifies(self):
        first = _record(self.admin, value=1)
        second = _record(self.admin, value=2)

        self.assertEqual(second.prev_hash, first.row_hash)
        self.assertEqual(len(second.row_hash), 64)
        self.assertEqual(verify_audit_chain(), {'checked': 2, 'broken': []})

    def test_tampering_with_sql_breaks_the_chain(self):
        _record(self.admin, value=1)
        target = _record(self.admin, value=2)
        _record(self.admin, value=3)

        AdminAccessAuditLog.objects.filter(pk=target.pk).update(payload={'value': 999})

        self.assertEqual(verify_audit_chain()['broken'], [target.public_id])

    def test_deleting_a_middle_row_is_detected(self):
        _record(self.admin, value=1)
        middle = _record(self.admin, value=2)
        last = _record(self.admin, value=3)

        AdminAccessAuditLog.objects.filter(pk=middle.pk).delete()

        self.assertEqual(verify_audit_chain()['broken'], [last.public_id])

    def test_rows_cannot_be_edited_or_deleted_through_the_model(self):
        log = _record(self.admin)

        with self.assertRaises(RuntimeError):
            log.save()
        with self.assertRaises(RuntimeError):
            log.delete()

    def test_retention_trims_the_head_and_remaining_chain_still_verifies(self):
        old = _record(self.admin, value=1)
        _record(self.admin, value=2)
        AdminAccessAuditLog.objects.filter(pk=old.pk).update(
            created_at=timezone.now() - timedelta(days=800)
        )

        self.assertEqual(purge_expired_admin_audit_logs(), 1)
        # Sửa created_at bằng SQL làm hỏng chính dòng đó, nhưng dòng đó đã bị dọn.
        self.assertEqual(verify_audit_chain(), {'checked': 1, 'broken': []})


class AuditLogFilterAndExportTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.superuser = make_admin('root@example.com', superuser=True)
        self.staff = make_admin('staff@example.com')
        self.url = reverse('admin-audit-log-list')
        self.export_url = reverse('admin-audit-log-export')

    def test_request_fingerprint_is_captured_from_the_api_call(self):
        self.client.force_authenticate(self.superuser)
        self.client.get(self.export_url, HTTP_USER_AGENT='AuditAgent/1.0')

        log = AdminAccessAuditLog.objects.get(action='audit_log_export')
        self.assertEqual(log.ip, '127.0.0.1')
        self.assertEqual(log.user_agent, 'AuditAgent/1.0')

    def test_superuser_filters_by_actor_date_and_search(self):
        _record(self.staff, action='suspend_account')
        _record(self.superuser, action='site_setting_update')
        self.client.force_authenticate(self.superuser)

        by_actor = self.client.get(
            self.url, {'scope': 'all', 'actor': self.staff.public_id}
        ).json()['results']
        by_search = self.client.get(self.url, {'scope': 'all', 'q': 'suspend'}).json()['results']
        today = timezone.localdate().isoformat()
        by_date = self.client.get(
            self.url, {'scope': 'all', 'date_from': today, 'date_to': today}
        ).json()['results']
        future = (timezone.localdate() + timedelta(days=1)).isoformat()
        none = self.client.get(self.url, {'scope': 'all', 'date_from': future}).json()['results']

        self.assertEqual([row['action'] for row in by_actor], ['suspend_account'])
        self.assertEqual([row['action'] for row in by_search], ['suspend_account'])
        self.assertEqual(len(by_date), 2)
        self.assertEqual(none, [])

    def test_invalid_date_range_is_rejected(self):
        self.client.force_authenticate(self.superuser)
        response = self.client.get(self.url, {'date_from': '2026-12-02', 'date_to': '2026-12-01'})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_export_is_superuser_only_csv_safe_and_audited(self):
        _record(self.staff, action='=HYPERLINK("http://evil")')

        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.get(self.export_url).status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(self.superuser)
        response = self.client.get(self.export_url, {'scope': 'all'})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response['Content-Type'], 'text/csv; charset=utf-8')
        body = b''.join(response.streaming_content).decode('utf-8')
        self.assertIn('created_at,action', body)
        self.assertIn("'=HYPERLINK", body)
        self.assertTrue(AdminAccessAuditLog.objects.filter(action='audit_log_export').exists())
