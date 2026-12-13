"""Kiểm thử chức năng xuất báo cáo phỏng vấn & đánh giá ứng viên (Excel 3 trang tính & PDF)."""

from datetime import timedelta
from io import BytesIO
from unittest.mock import patch

from django.urls import reverse
from django.utils import timezone
from openpyxl import load_workbook
from rest_framework.test import APITestCase

from apps.applications.models import Application, ApplicationReview
from apps.applications.services import (
    create_review_link,
    save_screening_review,
    submit_review,
)
from apps.applications.tasks import render_interview_report_pdf
from apps.employers.tests.factories import make_employer_ready
from apps.messaging.models import InterviewAppointment
from apps.messaging.services import (
    cancel_interview,
    save_my_review,
    save_proxy_review,
    schedule_interview_for_application,
)
from apps.messaging.tests.factories import ConnectFixture, User
from common.vietnam_time import vietnam_day_start, vietnam_today


def _sheet_text(ws):
    return '\n'.join(
        ' | '.join(str(cell) for cell in row if cell is not None)
        for row in ws.iter_rows(values_only=True)
    )


class EmployerInterviewReportTests(ConnectFixture, APITestCase):
    def setUp(self):
        super().setUp()
        # Ứng viên 1 (self.application): có ghi chú riêng, phiếu Sàng lọc, 2 vòng PV (1 diễn ra, 1 hủy)
        self.application.employer_note = 'Ứng viên rất tiềm năng cho team core'
        self.application.save(update_fields=['employer_note'])

        save_screening_review(
            self.application,
            changed_by=self.recruiter,
            data={
                'recommendation': ApplicationReview.Recommendation.STRONG_YES,
                'rating': 5,
                'strengths': 'Kinh nghiệm hệ thống phân tán tốt',
                'concerns': 'Mức lương mong muốn hơi cao',
            },
        )
        self.round1 = schedule_interview_for_application(
            self.recruiter,
            self.application.public_id,
            {
                'round_name': 'Vòng chuyên môn',
                'starts_at': timezone.now() + timedelta(days=1),
                'duration_minutes': 60,
                'mode': 'online',
                'meeting_url': 'https://meet.example.com/r1',
                'internal_note': 'Hỏi sâu về PostgreSQL',
            },
        )
        InterviewAppointment.objects.filter(pk=self.round1.pk).update(
            status='accepted', starts_at=timezone.now() - timedelta(hours=3)
        )
        self.round1.refresh_from_db()

        save_my_review(
            self.recruiter,
            self.round1.public_id,
            {
                'recommendation': ApplicationReview.Recommendation.YES,
                'rating': 4,
                'strengths': 'Giải thích kiến trúc rõ ràng',
                'concerns': 'Cần thêm ví dụ thực tế về Redis',
            },
        )
        save_proxy_review(
            self.recruiter,
            self.round1.public_id,
            {
                'reviewer_name': 'Anh Minh CTO',
                'recommendation': ApplicationReview.Recommendation.STRONG_YES,
                'rating': 5,
                'strengths': 'Tư duy sản phẩm sắc bén',
                'concerns': '',
            },
        )
        # 1 người chấm qua link đã chấm + 1 người chưa chấm
        _link_done, raw_token, _created = create_review_link(
            self.application,
            actor=self.recruiter,
            reviewer_name='Chị Lan Tech Lead',
            email='lan@acme.vn',
            interview=self.round1,
            notify=False,
        )
        submit_review(
            raw_token,
            recommendation=ApplicationReview.Recommendation.YES,
            rating=4,
            strengths='Code sạch, phản xạ tốt',
            concerns='Chưa quen Kubernetes',
        )
        create_review_link(
            self.application,
            actor=self.recruiter,
            reviewer_name='Anh Hùng PM',
            email='hung@acme.vn',
            interview=self.round1,
            notify=False,
        )

        # Vòng 2 bị hủy
        self.round2 = schedule_interview_for_application(
            self.recruiter,
            self.application.public_id,
            {
                'round_name': 'Vòng văn hóa',
                'starts_at': timezone.now() + timedelta(days=3),
                'duration_minutes': 45,
                'mode': 'onsite',
                'location': 'Tầng 12',
            },
        )
        cancel_interview(self.recruiter, self.round2.public_id, note='Chờ tổng hợp vòng 1')

        # Ứng viên 2: mới nộp, chưa có phỏng vấn hay đánh giá nào
        self.candidate2 = User.objects.create_user(
            email='uv2-report@example.com',
            password='x',
            role=User.Role.CANDIDATE,
            full_name='Trần Thị Bình',
        )
        self.application2 = Application.objects.create(
            job=self.job,
            candidate=self.candidate2,
            submitted_cv_version=self.application.submitted_cv_version,
            contact_name='Trần Thị Bình',
            contact_email='uv2-report@example.com',
            status=Application.Status.SUBMITTED,
        )

    def test_preview_respects_only_with_activity_and_cancelled_filter(self):
        self.login(self.recruiter)

        res_all = self.client.post(
            reverse('recruiter-interview-report-preview'),
            {'only_with_activity': False, 'include_cancelled_rounds': True},
            format='json',
        )
        self.assertEqual(res_all.status_code, 200, res_all.data)
        self.assertEqual(res_all.data['applications_count'], 2)
        self.assertEqual(res_all.data['interviews_count'], 2)
        self.assertEqual(res_all.data['reviews_count'], 4)

        res_active = self.client.post(
            reverse('recruiter-interview-report-preview'),
            {'only_with_activity': True, 'include_cancelled_rounds': False},
            format='json',
        )
        self.assertEqual(res_active.status_code, 200, res_active.data)
        self.assertEqual(res_active.data['applications_count'], 1)
        self.assertEqual(res_active.data['interviews_count'], 1)
        self.assertEqual(res_active.data['reviews_count'], 4)

    def test_xlsx_export_contains_three_sheets_with_overview_rounds_and_reviewer_comments(self):
        self.login(self.recruiter)
        response = self.client.post(
            reverse('recruiter-interview-report-xlsx'),
            {
                'public_ids': [self.application.public_id, self.application2.public_id],
                'include_private_notes': True,
                'include_cancelled_rounds': True,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn('bao-cao-phong-van-2-ung-vien-', response['Content-Disposition'])

        wb = load_workbook(BytesIO(response.content))
        self.assertEqual(
            wb.sheetnames,
            ['Tổng quan ứng viên', 'Chi tiết các vòng', 'Chi tiết nhận xét'],
        )

        overview = _sheet_text(wb['Tổng quan ứng viên'])
        self.assertIn('Trần Thị Bình', overview)
        self.assertIn('Ứng viên rất tiềm năng cho team core', overview)
        self.assertIn('4 phiếu', overview)

        rounds = _sheet_text(wb['Chi tiết các vòng'])
        self.assertIn('Vòng 1 · Vòng chuyên môn', rounds)
        self.assertIn('Vòng 2 · Vòng văn hóa', rounds)
        self.assertIn('Anh Hùng PM (hung@acme.vn)', rounds)
        self.assertIn('Hỏi sâu về PostgreSQL', rounds)

        reviews = _sheet_text(wb['Chi tiết nhận xét'])
        self.assertIn('Sàng lọc hồ sơ', reviews)
        self.assertIn('Kinh nghiệm hệ thống phân tán tốt', reviews)
        self.assertIn('Mức lương mong muốn hơi cao', reviews)
        self.assertIn('Chị Lan Tech Lead (lan@acme.vn)', reviews)
        self.assertIn('Code sạch, phản xạ tốt', reviews)
        self.assertIn('Chưa quen Kubernetes', reviews)
        self.assertIn('Anh Minh CTO', reviews)
        self.assertIn('Tư duy sản phẩm sắc bén', reviews)

    def test_xlsx_export_hides_private_notes_and_cancelled_rounds_when_disabled(self):
        self.login(self.recruiter)
        response = self.client.post(
            reverse('recruiter-interview-report-xlsx'),
            {
                'public_ids': [self.application.public_id],
                'include_private_notes': False,
                'include_cancelled_rounds': False,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        wb = load_workbook(BytesIO(response.content))
        overview = _sheet_text(wb['Tổng quan ứng viên'])
        rounds = _sheet_text(wb['Chi tiết các vòng'])

        self.assertNotIn('Ứng viên rất tiềm năng cho team core', overview)
        self.assertNotIn('Hỏi sâu về PostgreSQL', rounds)
        self.assertNotIn('Vòng 2 · Vòng văn hóa', rounds)
        self.assertIn('Vòng 1 · Vòng chuyên môn', rounds)

    def test_pdf_export_queues_renders_and_isolates_user_tokens(self):
        other_hr = User.objects.create_user(
            email='other-hr-report@example.com', password='x', role=User.Role.EMPLOYER
        )
        make_employer_ready(other_hr, company=self.company, candidate_data=True)

        self.login(self.recruiter)
        with (
            patch('apps.applications.tasks.render_interview_report_pdf.delay') as delayed,
            self.captureOnCommitCallbacks(execute=True),
        ):
            queued = self.client.post(
                reverse('recruiter-interview-report-pdf'),
                {'public_ids': [self.application.public_id]},
                format='json',
            )
        self.assertEqual(queued.status_code, 202, queued.data)
        token = queued.data['token']
        delayed.assert_called_once()

        # Render PDF (mock Chromium thành bytes PDF hợp lệ)
        with patch(
            'apps.applications.services.interview_report.render_html_pdf',
            return_value=b'%PDF-1.4 mock',
        ) as render_mock:
            render_interview_report_pdf(token, 'vi')
        html_arg = render_mock.call_args[0][0]
        self.assertIn('Kinh nghiệm hệ thống phân tán tốt', html_arg)
        self.assertIn('Chị Lan Tech Lead', html_arg)
        self.assertIn('Vòng 1 · Vòng chuyên môn', html_arg)
        self.assertIn('Quyết định phê duyệt hồ sơ', html_arg)
        self.assertIn('Phê duyệt tuyển dụng (Trúng tuyển)', html_arg)
        self.assertIn('Người phê duyệt', html_arg)

        # HR khác không tải được token này
        self.login(other_hr)
        forbidden = self.client.get(
            reverse('recruiter-interview-report-pdf-result', args=[token]), {'download': '1'}
        )
        self.assertEqual(forbidden.status_code, 400)

        # Chủ nhân tải được file PDF
        self.login(self.recruiter)
        ready = self.client.get(reverse('recruiter-interview-report-pdf-result', args=[token]))
        self.assertEqual(ready.status_code, 200)
        self.assertEqual(ready.data['status'], 'ready')

        download = self.client.get(
            reverse('recruiter-interview-report-pdf-result', args=[token]), {'download': '1'}
        )
        self.assertEqual(download.status_code, 200)
        self.assertEqual(download['Content-Type'], 'application/pdf')
        self.assertTrue(download.content.startswith(b'%PDF-1.4'))

    def test_other_hr_cannot_export_unowned_applications(self):
        other_hr = User.objects.create_user(
            email='stranger-hr@example.com', password='x', role=User.Role.EMPLOYER
        )
        make_employer_ready(other_hr, company=self.company, candidate_data=True)
        self.login(other_hr)

        response = self.client.post(
            reverse('recruiter-interview-report-xlsx'),
            {'public_ids': [self.application.public_id]},
            format='json',
        )
        self.assertEqual(response.status_code, 400)

    def test_date_range_filtering_by_interview_date_and_applied_date(self):
        self.login(self.recruiter)
        report_day = vietnam_today(self.round1.starts_at)
        Application.objects.filter(pk__in=[self.application.pk, self.application2.pk]).update(
            applied_at=vietnam_day_start(report_day) + timedelta(minutes=30)
        )
        # Chỉ ứng viên 1 có vòng phỏng vấn trong ngày theo giờ Việt Nam.
        res_interview = self.client.post(
            reverse('recruiter-interview-report-preview'),
            {
                'date_from': report_day.isoformat(),
                'date_to': report_day.isoformat(),
                'date_field': 'interview',
            },
            format='json',
        )
        self.assertEqual(res_interview.status_code, 200, res_interview.data)
        self.assertEqual(res_interview.data['applications_count'], 1)

        # Khoảng ngày quá khứ xa: không có vòng nào
        res_empty = self.client.post(
            reverse('recruiter-interview-report-preview'),
            {
                'date_from': (report_day - timedelta(days=30)).isoformat(),
                'date_to': (report_day - timedelta(days=10)).isoformat(),
                'date_field': 'interview',
            },
            format='json',
        )
        self.assertEqual(res_empty.status_code, 200, res_empty.data)
        self.assertEqual(res_empty.data['applications_count'], 0)

        # Cả hai hồ sơ nộp lúc 00:30 giờ Việt Nam trong ngày báo cáo.
        res_applied = self.client.post(
            reverse('recruiter-interview-report-preview'),
            {
                'date_from': report_day.isoformat(),
                'date_to': report_day.isoformat(),
                'date_field': 'applied',
                'only_with_activity': False,
            },
            format='json',
        )
        self.assertEqual(res_applied.status_code, 200, res_applied.data)
        self.assertEqual(res_applied.data['applications_count'], 2)

        # Ngày kết thúc trước ngày bắt đầu -> 400
        res_invalid = self.client.post(
            reverse('recruiter-interview-report-preview'),
            {
                'date_from': report_day.isoformat(),
                'date_to': (report_day - timedelta(days=2)).isoformat(),
            },
            format='json',
        )
        self.assertEqual(res_invalid.status_code, 400)
