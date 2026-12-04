"""Vòng đời vòng phỏng vấn theo hồ sơ và người phụ trách (ADR-0043)."""

from datetime import timedelta
from io import BytesIO

from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone
from openpyxl import load_workbook
from rest_framework.test import APITestCase

from apps.applications.models import Application, ApplicationReviewLink
from apps.employers.models import EmployerNotification, RecruiterProfile
from apps.employers.signals import recruiter_left_company
from apps.employers.tests.factories import make_employer_ready

from ..domain import LockedReason, Role
from ..models import Conversation, InterviewAppointment
from ..services import close_application_rounds, lock_reason
from .factories import ConnectFixture, User


class InterviewFlowTests(ConnectFixture, APITestCase):
    def setUp(self):
        super().setUp()
        self.colleague = User.objects.create_user(
            email='flow-colleague@example.com', password='x', role='employer', full_name='Lan'
        )
        make_employer_ready(self.colleague, company=self.company, candidate_data=True)
        self.itv = self.schedule(days=2, interviewers=[self.colleague.public_id])

    def schedule(self, *, days, interviewers=(), application=None):
        self.login(self.recruiter)
        response = self.client.post(
            reverse('employer-interviews'),
            {
                'application': (application or self.application).public_id,
                'round_name': 'Vòng kỹ thuật',
                'starts_at': (timezone.now() + timedelta(days=days)).isoformat(),
                'duration_minutes': 60,
                'mode': 'onsite',
                'location': 'Tầng 5, 12 Duy Tân',
                'interviewers': list(interviewers),
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201, response.data)
        return response.data['public_id']

    def interview(self, public_id=None):
        return InterviewAppointment.objects.get(public_id=public_id or self.itv)

    def invite_outsider(self):
        self.login(self.recruiter)
        response = self.client.post(
            reverse('recruiter-application-review-links', args=[self.application.public_id]),
            {'reviewer_name': 'Anh Giám đốc', 'interview': self.itv},
            format='json',
        )
        self.assertEqual(response.status_code, 201, response.data)
        return ApplicationReviewLink.objects.get(interview__public_id=self.itv)

    # Hồ sơ đóng thì vòng sắp tới bị hủy ---------------------------------------

    def test_withdrawing_cancels_upcoming_rounds_and_their_links(self):
        link = self.invite_outsider()
        self.login(self.candidate)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(
                reverse('candidate-application-withdraw', args=[self.application.public_id]),
                {},
                format='json',
            )
        self.assertLess(response.status_code, 300, response.data)

        interview = self.interview()
        self.assertEqual(interview.status, InterviewAppointment.Status.CANCELLED)
        self.assertIn('rút hồ sơ', interview.note)
        link.refresh_from_db()
        self.assertIsNotNone(link.revoked_at)
        # Vòng đã hủy: người tổ chức vẫn mở được hồ sơ từ lịch; người phỏng vấn thì không.
        self.login(self.recruiter)
        row = self.client.get(reverse('employer-interviews'), {'interview': self.itv}).data[0]
        self.assertEqual(row['application_public_id'], self.application.public_id)
        self.login(self.colleague)
        row = self.client.get(reverse('employer-interviews'), {'interview': self.itv}).data[0]
        self.assertIsNone(row['application_public_id'])
        self.assertTrue(
            EmployerNotification.objects.filter(
                recipient=self.colleague, event_type='interview_updated'
            ).exists()
        )

    def test_a_decision_cancels_upcoming_rounds_after_the_undo_window(self):
        past = self.interview()
        InterviewAppointment.objects.filter(pk=past.pk).update(
            status='accepted', starts_at=timezone.now() - timedelta(hours=3)
        )
        upcoming = self.schedule(days=3)
        self.login(self.recruiter)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(
                reverse('recruiter-application-decision', args=[self.application.public_id]),
                {'status': Application.Status.REJECTED},
                format='json',
            )
        self.assertEqual(response.status_code, 200, response.data)

        # Vòng đã diễn ra giữ nguyên để còn chấm; vòng sắp tới bị hủy.
        self.assertEqual(self.interview().status, InterviewAppointment.Status.ACCEPTED)
        self.assertEqual(self.interview(upcoming).status, InterviewAppointment.Status.CANCELLED)

    def test_an_undone_decision_keeps_the_rounds(self):
        Application.objects.filter(pk=self.application.pk).update(
            status=Application.Status.REJECTED
        )
        Application.objects.filter(pk=self.application.pk).update(
            status=Application.Status.SHORTLISTED
        )
        # Tác vụ hẹn giờ chạy sau khi đã hoàn tác: hồ sơ không còn đóng, không hủy gì.
        self.assertEqual(close_application_rounds(self.application.pk), 0)
        self.assertEqual(self.interview().status, InterviewAppointment.Status.PROPOSED)

    # Người phỏng vấn rời công ty ----------------------------------------------

    def test_a_departing_interviewer_leaves_upcoming_rounds_and_loses_links(self):
        self.login(self.recruiter)
        self.client.post(
            reverse('recruiter-application-review-links', args=[self.application.public_id]),
            {'colleagues': [self.colleague.public_id]},
            format='json',
        )
        # Gỡ thành viên / admin gỡ liên kết / bàn giao đều phát tín hiệu này.
        recruiter_left_company.send(
            sender=RecruiterProfile, user=self.colleague, company_id=self.company.pk
        )

        self.assertFalse(self.interview().interviewers.filter(pk=self.colleague.pk).exists())
        self.assertIsNotNone(ApplicationReviewLink.objects.get(recipient=self.colleague).revoked_at)
        self.assertTrue(
            EmployerNotification.objects.filter(
                recipient=self.recruiter, event_type='interview_updated'
            ).exists()
        )

    def test_chat_waits_for_a_handover_when_the_organizer_is_gone(self):
        conversation = Conversation.objects.get(job=self.job, candidate=self.candidate)
        self.assertNotEqual(lock_reason(conversation, Role.CANDIDATE), LockedReason.HANDOVER)

        User.objects.filter(pk=self.recruiter.pk).update(status=User.Status.INACTIVE)
        conversation = Conversation.objects.select_related('job__posted_by', 'candidate').get(
            pk=conversation.pk
        )
        self.assertEqual(lock_reason(conversation, Role.CANDIDATE), LockedReason.HANDOVER)

        # Owner bàn giao: hội thoại theo người phụ trách mới và mở lại.
        self.job.posted_by = self.colleague
        self.job.save(update_fields=['posted_by'])
        conversation = Conversation.objects.select_related('job__posted_by', 'candidate').get(
            pk=conversation.pk
        )
        self.assertNotEqual(lock_reason(conversation, Role.CANDIDATE), LockedReason.HANDOVER)

    # Xuất Excel ---------------------------------------------------------------

    def export(self, user, **data):
        self.login(user)
        today = timezone.localdate()
        return self.client.post(
            reverse('employer-interview-export'),
            {
                'date_from': today.isoformat(),
                'date_to': (today + timedelta(days=7)).isoformat(),
                **data,
            },
            format='json',
        )

    def sheets(self, response):
        self.assertEqual(response.status_code, 200, getattr(response, 'data', None))
        book = load_workbook(BytesIO(response.content))
        return {
            sheet.title: [[cell.value for cell in row] for row in sheet.iter_rows()]
            for sheet in book.worksheets
        }

    def test_export_has_schedule_and_reviewers_with_a_link_for_the_recipient(self):
        response = self.export(
            self.recruiter, recipient_name='Anh Giám đốc', recipient_email='boss@example.com'
        )
        self.assertIn('lich-phong-van-', response['Content-Disposition'])
        sheets = self.sheets(response)
        self.assertEqual(len(sheets), 2)
        schedule, reviewers = sheets.values()
        text = str(schedule)
        self.assertIn('Nguyễn Văn A', text)
        self.assertIn('Tầng 5, 12 Duy Tân', text)
        link = ApplicationReviewLink.objects.get()
        self.assertEqual((link.reviewer_name, link.email), ('Anh Giám đốc', 'boss@example.com'))
        self.assertIn('/d/', text)
        # Người nhận được liệt kê ở trang người đánh giá, cạnh người tổ chức và người phỏng vấn.
        self.assertIn('Anh Giám đốc', str(reviewers))
        self.assertIn('Lan', str(reviewers))

        # Xuất lại cho cùng người: dùng lại link, không tạo thêm.
        self.sheets(
            self.export(
                self.recruiter, recipient_name='Anh Giám đốc', recipient_email='boss@example.com'
            )
        )
        self.assertEqual(ApplicationReviewLink.objects.count(), 1)

    def test_an_interviewer_exports_without_contacts_or_links(self):
        schedule, reviewers = self.sheets(self.export(self.colleague)).values()
        self.assertIn('Nguyễn Văn A', str(schedule))
        self.assertNotIn('connect-uv@example.com', str(schedule))
        self.assertNotIn('Lan', [row[4] for row in reviewers])
        self.assertFalse(ApplicationReviewLink.objects.exists())
        # NTD công ty khác không thấy buổi nào.
        schedule, _reviewers = self.sheets(self.export(self.outsider)).values()
        self.assertNotIn('Nguyễn Văn A', str(schedule))

    def test_export_query_count_stays_flat(self):
        def count():
            with CaptureQueriesContext(connection) as ctx:
                self.sheets(self.export(self.recruiter))
            return len(ctx.captured_queries)

        one = count()
        other = self.make_job('Frontend Developer')
        for days in (3, 4):
            self.schedule(
                days=days,
                interviewers=[self.colleague.public_id],
                application=self.apply(self.candidate, other) if days == 3 else None,
            )
        self.assertEqual(count(), one)
