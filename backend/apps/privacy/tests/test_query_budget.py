"""Hợp đồng số query cho hàng chờ và thống kê yêu cầu dữ liệu cá nhân."""

from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.accounts.services import issue_tokens
from apps.accounts.tests.factories import make_admin

from ..models import DataSubjectRequest

# 2 query xác thực JWT (User + AuthSession) + 1 COUNT (pagination) + 1 SELECT
# (select_related user, handled_by). Phẳng theo số bản ghi.
JWT_AUTH_QUERIES = 2
ADMIN_DATA_REQUEST_LIST_QUERY_BUDGET = JWT_AUTH_QUERIES + 2
ADMIN_DATA_REQUEST_SUMMARY_QUERY_BUDGET = JWT_AUTH_QUERIES + 1


class PrivacyAdminQueryBudgetTests(APITestCase):
    def setUp(self):
        self.admin = make_admin()
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {issue_tokens(self.admin)["access"]}')
        for idx in range(5):
            candidate = User.objects.create_user(
                f'budget-dsr-{idx}@example.com',
                'Password@123',
                role=User.Role.CANDIDATE,
                full_name=f'Ứng viên {idx}',
            )
            DataSubjectRequest.objects.create(
                user=candidate,
                kind=(
                    DataSubjectRequest.Kind.ERASURE
                    if idx % 2 == 0
                    else DataSubjectRequest.Kind.EXPORT
                ),
                note=f'Ghi chú {idx}',
            )

    def test_admin_list_query_count_stays_flat(self):
        url = reverse('admin-privacy-request-list')
        with self.assertNumQueries(ADMIN_DATA_REQUEST_LIST_QUERY_BUDGET):
            response = self.client.get(url, {'status': 'pending'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 5)

    def test_admin_summary_query_count_stays_flat(self):
        url = reverse('admin-privacy-request-summary')
        with self.assertNumQueries(ADMIN_DATA_REQUEST_SUMMARY_QUERY_BUDGET):
            response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['pending'], 5)
