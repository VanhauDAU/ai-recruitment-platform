"""Vòng đời vòng phỏng vấn theo hồ sơ, người chấm theo email và xuất lịch (ADR-0043, ADR-0045)."""

from datetime import timedelta
from io import BytesIO
from unittest.mock import patch

from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone
from openpyxl import load_workbook
from rest_framework.test import APITestCase

from apps.applications.models import Application, ApplicationReviewLink
from apps.employers.models import RecruiterProfile
from apps.employers.signals import recruiter_left_company
from apps.employers.tests.factories import make_employer_ready

from ..domain import LockedReason, Role
from ..models import Conversation, InterviewAppointment
from ..services import (
    close_application_rounds,
    follow_up_unanswered_interviews,
    lock_reason,
)
from .factories import ConnectFixture, User

BOSS = {'name': 'Sếp C', 'email': 'sep.c@partner.vn'}


class InterviewFlowTests(ConnectFixture, APITestCase):
    def setUp(self):
        super().setUp()
        self.colleague = User.objects.create_user(
            email='flow-colleague@example.com', password='x', role='employer', full_name='Lan'
        )
        make_employer_ready(self.colleague, company=self.company, candidate_data=True)
        self.start = timezone.now() + timedelta(days=2)
        self.itv = self.schedule(starts_at=self.start, reviewers=[BOSS])

    def schedule(self, *, starts_at=None, days=2, reviewers=(), application=None, by=None):
        self.login(by or self.recruiter)
        response = self.client.post(
            reverse('employer-interviews'),
            {
                'application': (application or self.application).public_id,
                'round_name': 'Vòng kỹ thuật',
                'starts_at': (starts_at or timezone.now() + timedelta(days=days)).isoformat(),
                'duration_minutes': 60,
                'mode': 'onsite',
                'location': 'Tầng 5, 12 Duy Tân',
                'reviewers': list(reviewers),
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201, response.data)
        return response.data['public_id']

    def interview(self, public_id=None):
        return InterviewAppointment.objects.get(public_id=public_id or self.itv)

    def colleague_round(self, **overrides):
        """HR B đăng tin riêng và xếp cùng Sếp C vào đúng giờ của HR A."""
        job = self.make_job('QA Engineer', posted_by=self.colleague)
        application = self.apply(self.candidate, job)
        return self.schedule(
            **{
                'starts_at': self.start,
                'reviewers': [BOSS],
                'application': application,
                'by': self.colleague,
                **overrides,
            }
        )

    def emailed_link(self):
        """Link mời đã gửi email (worker đã chạy): đổi giờ/hủy sẽ báo người chấm."""
        ApplicationReviewLink.objects.update(emailed_at=timezone.now(), pending_email='')
        return ApplicationReviewLink.objects.get()

    def test_withdrawing_cancels_upcoming_rounds_and_tells_reviewers(self):
        link = self.emailed_link()
        self.login(self.candidate)
        with (
            patch('apps.messaging.services.interviews.enqueue_review_link_email') as emailed,
            self.captureOnCommitCallbacks(execute=True),
        ):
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
        emailed.assert_called_once()
        self.assertEqual(emailed.call_args.kwargs, {'kind': 'cancelled'})
        self.login(self.recruiter)
        row = self.client.get(reverse('employer-interviews'), {'interview': self.itv}).data[0]
        self.assertEqual(row['application_public_id'], self.application.public_id)
        self.login(self.colleague)
        row = self.client.get(
            reverse('employer-interviews'), {'interview': self.itv, 'scope': 'company'}
        ).data[0]
        self.assertIsNone(row['application_public_id'])

    def test_rescheduling_moves_links_and_tells_reviewers_once_the_new_time_is_accepted(self):
        link = self.emailed_link()
        self.login(self.recruiter)
        with (
            patch('apps.messaging.services.interviews.enqueue_review_link_email') as emailed,
            self.captureOnCommitCallbacks(execute=True),
        ):
            moved = self.client.post(
                reverse('employer-interviews'),
                {
                    'application': self.application.public_id,
                    'starts_at': (self.start + timedelta(days=1)).isoformat(),
                    'mode': 'onsite',
                    'location': 'Tầng 5, 12 Duy Tân',
                    'replaces': self.itv,
                },
                format='json',
            )
        self.assertEqual(moved.status_code, 201, moved.data)
        link.refresh_from_db()
        self.assertEqual(link.interview.public_id, moved.data['public_id'])
        self.assertIsNone(link.revoked_at)
        emailed.assert_not_called()
        self.assertEqual(link.pending_email, 'rescheduled')

        self.login(self.candidate)
        with (
            patch('apps.applications.services.reviews.enqueue_review_link_email') as released,
            self.captureOnCommitCallbacks(execute=True),
        ):
            accepted = self.client.post(
                reverse('candidate-interview-respond', args=[moved.data['public_id']]),
                {'action': 'accept'},
                format='json',
            )
        self.assertEqual(accepted.status_code, 200, accepted.data)
        self.assertEqual(released.call_args.kwargs, {'kind': 'rescheduled'})

    def test_reviewers_invited_without_email_get_no_mail_now_or_on_reschedule(self):
        ApplicationReviewLink.objects.update(emailed_at=None)  # Sếp C cũng chưa nhận mail mời
        self.login(self.recruiter)
        with (
            patch('apps.applications.services.reviews.enqueue_review_link_email') as invited,
            patch('apps.messaging.services.interviews.enqueue_review_link_email') as moved_mail,
            self.captureOnCommitCallbacks(execute=True),
        ):
            quiet = self.client.post(
                reverse('employer-interviews'),
                {
                    'application': self.application.public_id,
                    'starts_at': (self.start + timedelta(days=4)).isoformat(),
                    'mode': 'onsite',
                    'location': 'Tầng 5, 12 Duy Tân',
                    'reviewers': [{'name': 'Anh D', 'email': 'anh.d@partner.vn'}],
                    'notify_reviewers': False,
                },
                format='json',
            )
            moved = self.client.post(
                reverse('employer-interviews'),
                {
                    'application': self.application.public_id,
                    'starts_at': (self.start + timedelta(days=1)).isoformat(),
                    'mode': 'onsite',
                    'location': 'Tầng 5, 12 Duy Tân',
                    'replaces': self.itv,
                },
                format='json',
            )

        self.assertEqual(quiet.status_code, 201, quiet.data)
        self.assertEqual(moved.status_code, 201, moved.data)
        self.assertTrue(ApplicationReviewLink.objects.filter(email='anh.d@partner.vn').exists())
        invited.assert_not_called()
        moved_mail.assert_not_called()

    def respond(self, action, public_id=None, note=''):
        self.login(self.candidate)
        return self.client.post(
            reverse('candidate-interview-respond', args=[public_id or self.itv]),
            {'action': action, 'note': note},
            format='json',
        )

    def test_candidate_may_ask_another_time_after_accepting_until_two_hours_before(self):
        self.assertEqual(self.respond('accept').status_code, 200)
        with (
            patch('apps.messaging.services.interviews.enqueue_interview_calendar') as calendar,
            self.captureOnCommitCallbacks(execute=True),
        ):
            asked = self.respond('reschedule', note='Chiều thứ Sáu được không ạ?')
        self.assertEqual(asked.status_code, 200, asked.data)
        self.assertEqual(self.interview().status, InterviewAppointment.Status.RESCHEDULE_REQUESTED)
        self.assertEqual(calendar.call_args.kwargs, {'cancelled': True})

        late = self.schedule(starts_at=timezone.now() + timedelta(minutes=90), days=None)
        InterviewAppointment.objects.filter(public_id=late).update(status='accepted')
        refused = self.respond('reschedule', public_id=late)
        self.assertEqual(refused.status_code, 400)
        self.assertEqual(self.respond('decline', public_id=late).status_code, 400)

    def test_unanswered_invitation_is_reminded_flagged_then_cancelled_on_its_own(self):
        start = self.interview().starts_at
        target = 'apps.messaging.services.background'
        with (
            patch(f'{target}.notify_interview_response_reminder') as reminded,
            patch(f'{target}.notify_interview_unanswered') as flagged,
        ):
            follow_up_unanswered_interviews(start - timedelta(hours=30))
            reminded.assert_not_called()
            follow_up_unanswered_interviews(start - timedelta(hours=23))
            follow_up_unanswered_interviews(start - timedelta(hours=22))
            self.assertEqual(reminded.call_count, 1)
            follow_up_unanswered_interviews(start - timedelta(hours=1))
            follow_up_unanswered_interviews(start - timedelta(minutes=30))
            self.assertEqual(flagged.call_count, 1)

        with patch('apps.messaging.services.interviews.enqueue_review_link_email'):
            follow_up_unanswered_interviews(start + timedelta(minutes=1))

        interview = self.interview()
        self.assertEqual(interview.status, InterviewAppointment.Status.CANCELLED)
        self.assertIn('không trả lời', interview.note)
        self.assertIsNotNone(ApplicationReviewLink.objects.get().revoked_at)

    def test_changing_the_place_tells_reviewers_who_got_the_invitation(self):
        self.emailed_link()
        self.login(self.recruiter)
        with (
            patch('apps.messaging.services.interviews.enqueue_review_link_email') as emailed,
            self.captureOnCommitCallbacks(execute=True),
        ):
            response = self.client.patch(
                reverse('employer-interview', args=[self.itv]),
                {'location': 'Tầng 8, 12 Duy Tân'},
                format='json',
            )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(emailed.call_args.kwargs, {'kind': 'updated'})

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

        self.assertEqual(self.interview().status, InterviewAppointment.Status.ACCEPTED)
        self.assertEqual(self.interview(upcoming).status, InterviewAppointment.Status.CANCELLED)

    def test_an_undone_decision_keeps_the_rounds(self):
        Application.objects.filter(pk=self.application.pk).update(
            status=Application.Status.REJECTED
        )
        Application.objects.filter(pk=self.application.pk).update(
            status=Application.Status.SHORTLISTED
        )
        self.assertEqual(close_application_rounds(self.application.pk), 0)
        self.assertEqual(self.interview().status, InterviewAppointment.Status.PROPOSED)

    def test_a_departing_hr_loses_links_sent_to_their_email(self):
        self.login(self.recruiter)
        self.client.post(
            reverse('recruiter-application-review-links', args=[self.application.public_id]),
            {'reviewer_name': 'Lan', 'email': self.colleague.email},
            format='json',
        )
        recruiter_left_company.send(
            sender=RecruiterProfile, user=self.colleague, company_id=self.company.pk
        )

        self.assertIsNotNone(
            ApplicationReviewLink.objects.get(email=self.colleague.email).revoked_at
        )
        self.assertIsNone(ApplicationReviewLink.objects.get(email=BOSS['email']).revoked_at)

    def test_chat_waits_for_a_handover_when_the_organizer_is_gone(self):
        conversation = Conversation.objects.get(job=self.job, candidate=self.candidate)
        self.assertNotEqual(lock_reason(conversation, Role.CANDIDATE), LockedReason.HANDOVER)

        User.objects.filter(pk=self.recruiter.pk).update(status=User.Status.INACTIVE)
        conversation = Conversation.objects.select_related('job__posted_by', 'candidate').get(
            pk=conversation.pk
        )
        self.assertEqual(lock_reason(conversation, Role.CANDIDATE), LockedReason.HANDOVER)

        self.job.posted_by = self.colleague
        self.job.save(update_fields=['posted_by'])
        conversation = Conversation.objects.select_related('job__posted_by', 'candidate').get(
            pk=conversation.pk
        )
        self.assertNotEqual(lock_reason(conversation, Role.CANDIDATE), LockedReason.HANDOVER)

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

    def test_reviewer_export_lists_every_company_round_of_that_email_with_its_own_link(self):
        InterviewAppointment.objects.filter(public_id=self.itv).update(
            note='Mang theo CCCD', internal_note='Hỏi sâu System Design'
        )
        self.colleague_round()
        links_before = ApplicationReviewLink.objects.count()

        response = self.export(self.recruiter, reviewer_email='Sep.C@Partner.vn')

        self.assertIn('lich-phong-van-', response['Content-Disposition'])
        book = load_workbook(BytesIO(response.content))
        self.assertEqual(len(book.worksheets), 1)
        ws = book.active
        self.assertEqual(ws.title, 'Lịch phỏng vấn')
        self.assertEqual(str(ws.page_setup.paperSize), ws.PAPERSIZE_A4)
        self.assertEqual(ws.page_setup.orientation, 'landscape')
        self.assertEqual(ws.page_setup.fitToWidth, 1)
        text = str([[cell.value for cell in row] for row in ws.iter_rows()])
        self.assertIn('Vòng kỹ thuật', text)
        self.assertIn('QA Engineer', text)
        self.assertIn('Hỏi sâu System Design', text)
        self.assertIn('Trùng giờ', text)
        self.assertIn('Lan', text)
        self.assertIn('/d/', text)
        self.assertIn('2 buổi (Sáng:', text)
        self.assertNotIn('Mang theo CCCD', text)
        self.assertNotIn(self.candidate.email, text)
        self.assertNotIn('Chưa chấm', text)
        self.assertEqual(ApplicationReviewLink.objects.count(), links_before)

        nobody = str(self.sheets(self.export(self.recruiter, reviewer_email='ai.do@partner.vn')))
        self.assertNotIn('Vòng kỹ thuật', nobody)
        self.assertEqual(ApplicationReviewLink.objects.count(), links_before)
        self.assertEqual(self.export(self.recruiter, reviewer_email='sep.c@').status_code, 400)

    def test_operations_export_shows_contacts_only_for_own_rounds(self):
        self.colleague_round(starts_at=self.start + timedelta(hours=3))

        mine = str(self.sheets(self.export(self.recruiter)))
        self.assertIn(self.candidate.email, mine)
        self.assertIn('0/2 đã chấm', mine)
        self.assertIn('Sếp C: Chưa chấm', mine)
        self.assertNotIn('QA Engineer', mine)

        company = str(self.sheets(self.export(self.colleague, scope='company')))
        self.assertIn('Vòng kỹ thuật', company)
        self.assertIn('QA Engineer', company)
        self.assertEqual(company.count(self.candidate.email), 1)

        outsider = str(self.sheets(self.export(self.outsider, scope='company')))
        self.assertNotIn('Nguyễn Văn A', outsider)

    def test_export_excludes_inactive_rounds_on_request(self):
        other_job = self.make_job('QA Engineer')
        cancelled_id = self.schedule(days=3, application=self.apply(self.candidate, other_job))
        InterviewAppointment.objects.filter(public_id=cancelled_id).update(
            status=InterviewAppointment.Status.CANCELLED
        )

        text = str(self.sheets(self.export(self.recruiter, exclude_inactive=True)))
        self.assertIn('Nguyễn Văn A', text)
        self.assertNotIn('QA Engineer', text)

    def test_pdf_export_queues_job_renders_qr_svg_and_isolates_user_tokens(self):
        from ..services import build_interview_schedule_html, read_pending_interview_schedule_pdf
        from ..tasks import render_interview_schedule_pdf

        self.login(self.recruiter)
        today = timezone.localdate()
        with patch('apps.messaging.api.views.interviews.render_interview_schedule_pdf.delay'):
            queued = self.client.post(
                reverse('employer-interview-export-pdf'),
                {
                    'date_from': today.isoformat(),
                    'date_to': (today + timedelta(days=7)).isoformat(),
                    'reviewer_email': BOSS['email'],
                },
                format='json',
            )
        self.assertEqual(queued.status_code, 202, getattr(queued, 'data', None))
        self.assertEqual(set(queued.data), {'token', 'status'})
        token = queued.data['token']

        pending = read_pending_interview_schedule_pdf(token)
        html = build_interview_schedule_html(pending['document'])
        self.assertIn('<svg ', html)
        self.assertIn('A4 landscape', html)
        self.assertIn('Sếp C', html)

        with patch(
            'apps.messaging.services.interview_export.render_html_pdf',
            return_value=b'%PDF-1.4 mock',
        ):
            render_interview_schedule_pdf(token, 'vi')

        # Người khác cùng hoặc khác công ty không đọc được kết quả PDF của người xuất.
        self.login(self.colleague)
        denied = self.client.get(reverse('employer-interview-export-pdf-result', args=[token]))
        self.assertEqual(denied.status_code, 400)

        self.login(self.recruiter)
        status_resp = self.client.get(reverse('employer-interview-export-pdf-result', args=[token]))
        self.assertEqual(status_resp.data['status'], 'ready')
        download = self.client.get(
            reverse('employer-interview-export-pdf-result', args=[token]), {'download': '1'}
        )
        self.assertEqual(download.status_code, 200)
        self.assertEqual(download['Content-Type'], 'application/pdf')
        self.assertTrue(download.content.startswith(b'%PDF'))

    def test_inviting_the_same_email_again_reuses_the_round_link(self):
        self.login(self.recruiter)
        with patch('apps.applications.services.reviews.enqueue_review_link_email') as emailed:
            invited = self.client.post(
                reverse('recruiter-application-review-links', args=[self.application.public_id]),
                {'reviewer_name': 'Sếp', 'email': 'SEP.C@partner.vn', 'interview': self.itv},
                format='json',
            )
            emailed.assert_not_called()
        self.assertFalse(invited.data['results'][0]['created'])
        self.assertEqual(ApplicationReviewLink.objects.count(), 1)

    def test_export_query_count_stays_flat(self):
        def count():
            with CaptureQueriesContext(connection) as ctx:
                self.sheets(self.export(self.recruiter, scope='company'))
            return len(ctx.captured_queries)

        one = count()
        other = self.make_job('Frontend Developer')
        for days in (3, 4):
            self.schedule(
                days=days,
                reviewers=[{'name': f'Người {days}', 'email': f'n{days}@partner.vn'}],
                application=self.apply(self.candidate, other) if days == 3 else None,
            )
        self.assertEqual(count(), one)
