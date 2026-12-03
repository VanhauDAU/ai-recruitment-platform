from io import BytesIO

from django.urls import reverse
from openpyxl import load_workbook
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.employers.models import Company, RecruiterProfile

PAYLOAD = {
    'title': 'Tin tuyển dụng',
    'scope': 'Trang 1, lọc: Đang tuyển',
    'columns': [{'label': 'Tin'}, {'label': 'Hồ sơ', 'kind': 'int'}],
    'rows': [['Kế toán', 3], ['Lập trình viên', 12]],
}


def _cells(response):
    sheet = load_workbook(BytesIO(response.content)).active
    return [str(cell.value) for row in sheet.iter_rows() for cell in row if cell.value is not None]


class TableExportApiTests(APITestCase):
    def setUp(self):
        self.employer = User.objects.create_user(
            email='export-employer@example.com',
            password='Password@123',
            role=User.Role.EMPLOYER,
            full_name='Nguyễn An',
            email_verified=True,
        )
        company = Company.objects.create(
            company_name='Công ty Acme', tax_code='0101234567', created_by=self.employer
        )
        RecruiterProfile.objects.create(user=self.employer, company=company)

    def test_employer_gets_a_branded_workbook_of_the_rows_on_screen(self):
        self.client.force_authenticate(self.employer)
        response = self.client.post(reverse('employer-table-export'), PAYLOAD, format='json')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response['Content-Type'],
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        cells = _cells(response)
        for expected in (
            'Tin tuyển dụng',
            'Đơn vị: Công ty Acme',
            'Phạm vi: Trang 1, lọc: Đang tuyển',
            'Người xuất: Nguyễn An',
            'Số dòng: 2',
            'Lập trình viên',
            '12',
        ):
            self.assertIn(expected, cells)

    def test_rows_must_match_the_columns(self):
        self.client.force_authenticate(self.employer)
        response = self.client.post(
            reverse('employer-table-export'),
            {**PAYLOAD, 'rows': [['Kế toán']]},
            format='json',
        )
        self.assertEqual(response.status_code, 400)

    def test_cells_only_take_plain_values(self):
        self.client.force_authenticate(self.employer)
        response = self.client.post(
            reverse('employer-table-export'),
            {**PAYLOAD, 'rows': [['Kế toán', {'nested': 1}]]},
            format='json',
        )
        self.assertEqual(response.status_code, 400)

    def test_each_portal_only_serves_its_own_accounts(self):
        self.assertEqual(
            self.client.post(reverse('employer-table-export'), PAYLOAD, format='json').status_code,
            401,
        )
        self.client.force_authenticate(self.employer)
        self.assertEqual(
            self.client.post(reverse('admin-table-export'), PAYLOAD, format='json').status_code, 403
        )
