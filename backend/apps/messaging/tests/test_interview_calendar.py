"""Trang lịch phỏng vấn (ADR-0035): quyền xem, đặt lịch từ hồ sơ, người phỏng vấn, .ics."""

from datetime import timedelta

from django.core import mail
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.candidates.models import CandidateNotification
from apps.employers.models import EmployerNotification
from apps.employers.tests.factories import make_employer_ready
from apps.jobs.tests.factories import enable_email_notifications
from common.vietnam_time import vietnam_today

from ..domain import InterviewDisplay, interview_display_status
from ..models import Conversation, InterviewAppointment
from ..services import interview_ics, send_interview_calendar
from .factories import ConnectFixture, User


def _at(**delta):
    return (timezone.now() + timedelta(**delta)).isoformat()


class DisplayStatusTests(APITestCase):
    def test_one_label_set_from_status_and_time(self):
        now = timezone.now()
        start = now + timedelta(hours=1)

        def label(status, starts_at):
            return interview_display_status(status, starts_at, 60, now)

        self.assertEqual(label('proposed', start), InterviewDisplay.AWAITING)
        self.assertEqual(label('proposed', now - timedelta(minutes=1)), InterviewDisplay.EXPIRED)
        self.assertEqual(label('accepted', start), InterviewDisplay.CONFIRMED)
        self.assertEqual(label('accepted', now - timedelta(minutes=10)), InterviewDisplay.ONGOING)
        self.assertEqual(label('accepted', now - timedelta(hours=2)), InterviewDisplay.DONE)
        self.assertEqual(label('cancelled', start), InterviewDisplay.CANCELLED)


class InterviewCalendarTests(ConnectFixture, APITestCase):
    def setUp(self):
        super().setUp()
        self.colleague = User.objects.create_user(
            email='connect-colleague@example.com', password='x', role='employer', full_name='Lan'
        )
        make_employer_ready(self.colleague, company=self.company, candidate_data=True)

    def schedule(self, **overrides):
        self.login(self.recruiter)
        payload = {
            'application': self.application.public_id,
            'round_name': 'Phỏng vấn kỹ thuật',
            'starts_at': _at(days=2),
            'duration_minutes': 60,
            'mode': 'online',
            'meeting_url': 'https://meet.example.com/abc',
            'interviewers': [self.colleague.public_id],
            **overrides,
        }
        return self.client.post(reverse('employer-interviews'), payload, format='json')

    def calendar(self, user, **params):
        self.login(user)
        today = vietnam_today()
        query = {
            'date_from': today.isoformat(),
            'date_to': (today + timedelta(days=30)).isoformat(),
            **params,
        }
        return self.client.get(reverse('employer-interviews'), query)

    def test_scheduling_from_the_application_opens_the_conversation(self):
        response = self.schedule()

        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data['access'], 'organizer')
        self.assertEqual(response.data['round_name'], 'Phỏng vấn kỹ thuật')
        self.assertEqual(response.data['display_status'], 'awaiting')
        self.assertEqual([p['name'] for p in response.data['interviewers']], ['Lan'])
        conversation = Conversation.objects.get(job=self.job, candidate=self.candidate)
        self.assertEqual(response.data['conversation_public_id'], conversation.public_id)
        self.assertTrue(conversation.messages.filter(kind='interview').exists())
        self.application.refresh_from_db()
        self.assertEqual(self.application.status, 'interviewed')
        self.assertTrue(
            EmployerNotification.objects.filter(
                recipient=self.colleague, event_type='interview_assigned'
            ).exists()
        )

    def test_colleague_list_marks_who_can_interview(self):
        pending = User.objects.create_user(
            email='connect-pending@example.com', password='x', role='employer', full_name='Mai'
        )
        make_employer_ready(pending, company=self.company, candidate_data=False)
        self.login(self.recruiter)

        rows = self.client.get(reverse('employer-interviewers')).data

        self.assertEqual(
            [(row['name'], row['eligible']) for row in rows], [('Lan', True), ('Mai', False)]
        )
        refused = self.schedule(interviewers=[pending.public_id])
        self.assertEqual(refused.status_code, 400)

    def test_only_active_colleagues_of_the_company_can_interview(self):
        self.assertEqual(self.schedule(interviewers=[self.outsider.public_id]).status_code, 400)
        self.assertEqual(self.schedule(interviewers=[self.candidate.public_id]).status_code, 400)
        self.assertFalse(InterviewAppointment.objects.exists())

    def test_organizer_interviewer_and_owner_see_different_detail(self):
        self.schedule()

        mine = self.calendar(self.recruiter)
        self.assertEqual(mine.status_code, 200, mine.data)
        self.assertEqual(mine.data[0]['candidate']['email'], self.candidate.email)
        self.assertTrue(mine.data[0]['actions']['reschedule'])

        invited = self.calendar(self.colleague).data[0]
        self.assertEqual(invited['access'], 'interviewer')
        self.assertIsNone(invited['candidate']['email'])
        # Người phỏng vấn đọc được CV (mã hồ sơ), nhưng không có email, hội thoại hay thao tác.
        self.assertEqual(invited['application_public_id'], mine.data[0]['application_public_id'])
        self.assertIsNone(invited['conversation_public_id'])
        self.assertEqual(invited['interviewers'][0]['email'], self.colleague.email)
        self.assertFalse(any(invited['actions'].values()))

        self.assertEqual(self.calendar(self.outsider).data, [])
        # Đồng nghiệp không phải owner: scope=company vẫn chỉ thấy lịch của mình.
        lone = User.objects.create_user(email='connect-lone@example.com', password='x')
        lone.role = 'employer'
        lone.save(update_fields=['role'])
        make_employer_ready(lone, company=self.company, candidate_data=True)
        self.assertEqual(self.calendar(lone, scope='company').data, [])

    def test_owner_sees_the_whole_company_in_short_form(self):
        job = self.make_job('Tester', posted_by=self.colleague)
        application = self.apply(self.candidate, job)
        self.login(self.colleague)
        self.client.post(
            reverse('employer-interviews'),
            {
                'application': application.public_id,
                'starts_at': _at(days=3),
                'mode': 'onsite',
                'location': 'Tầng 5',
            },
            format='json',
        )

        rows = self.calendar(self.recruiter, scope='company').data
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['access'], 'company')
        self.assertIsNone(rows[0]['conversation_public_id'])
        self.assertEqual(self.calendar(self.recruiter).data, [])
        member = self.calendar(self.recruiter, scope='company', member=self.colleague.public_id)
        self.assertEqual(len(member.data), 1)

    def test_range_is_required_and_bounded(self):
        self.login(self.recruiter)
        self.assertEqual(self.client.get(reverse('employer-interviews')).status_code, 400)
        today = vietnam_today()
        too_long = self.calendar(self.recruiter, date_to=(today + timedelta(days=120)).isoformat())
        self.assertEqual(too_long.status_code, 400)

    def test_application_history_includes_superseded_rounds(self):
        first = self.schedule().data['public_id']
        self.schedule(starts_at=_at(days=4), replaces=first)
        self.login(self.recruiter)

        history = self.client.get(
            reverse('employer-interviews'), {'application': self.application.public_id}
        )

        self.assertEqual([row['status'] for row in history.data], ['proposed', 'superseded'])
        self.assertEqual(len(self.calendar(self.recruiter).data), 1)
        old = history.data[1]['public_id']
        one = self.client.get(reverse('employer-interviews'), {'interview': old})
        self.assertEqual([row['public_id'] for row in one.data], [old])

    def test_summary_counts_live_interviews(self):
        self.schedule(starts_at=_at(days=1))
        self.login(self.recruiter)

        summary = self.client.get(reverse('employer-interview-summary')).data

        self.assertEqual(summary['upcoming'], 1)
        self.assertEqual(summary['awaiting'], 1)
        self.assertEqual(summary['reschedule_requested'], 0)
        self.assertTrue(summary['company_scope'])
        self.login(self.colleague)
        self.assertFalse(
            self.client.get(reverse('employer-interview-summary')).data['company_scope']
        )

    def test_conflicts_name_who_is_busy_without_the_candidate(self):
        start = timezone.now() + timedelta(days=2)
        self.schedule(starts_at=start.isoformat())
        self.login(self.recruiter)

        clash = self.client.get(
            reverse('employer-interview-conflicts'),
            {'starts_at': (start + timedelta(minutes=30)).isoformat(), 'duration_minutes': 30},
        )
        free = self.client.get(
            reverse('employer-interview-conflicts'),
            {'starts_at': (start + timedelta(hours=1)).isoformat(), 'duration_minutes': 30},
        )

        self.assertEqual(len(clash.data), 1)
        self.assertEqual(clash.data[0]['people'], ['HR'])
        self.assertTrue(clash.data[0]['includes_me'])
        self.assertEqual(clash.data[0]['colleagues'], [])
        self.assertNotIn('candidate', clash.data[0])
        self.assertEqual(free.data, [])

        # Chọn đồng nghiệp Lan (người phỏng vấn của buổi đó): tên Lan tách khỏi "của bạn".
        with_lan = self.client.get(
            reverse('employer-interview-conflicts'),
            {
                'starts_at': (start + timedelta(minutes=30)).isoformat(),
                'duration_minutes': 30,
                'interviewers': self.colleague.public_id,
            },
        )
        self.assertEqual(with_lan.data[0]['people'], ['HR', 'Lan'])
        self.assertEqual(with_lan.data[0]['colleagues'], ['Lan'])

        # Lan tự đặt lịch khác: buổi của HR mà Lan phỏng vấn là "của bạn" với Lan.
        self.login(self.colleague)
        mine = self.client.get(
            reverse('employer-interview-conflicts'),
            {'starts_at': (start + timedelta(minutes=30)).isoformat(), 'duration_minutes': 30},
        )
        self.assertTrue(mine.data[0]['includes_me'])
        self.assertEqual(mine.data[0]['colleagues'], [])

    def test_editing_the_place_notifies_and_bumps_the_calendar(self):
        interview_id = self.schedule().data['public_id']
        CandidateNotification.objects.all().delete()

        response = self.client.patch(
            reverse('employer-interview', args=[interview_id]),
            {'meeting_url': 'https://meet.example.com/new', 'interviewers': []},
            format='json',
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['interviewers'], [])
        interview = InterviewAppointment.objects.get(public_id=interview_id)
        self.assertEqual(interview.ics_sequence, 1)
        self.assertEqual(
            list(CandidateNotification.objects.values_list('event_type', flat=True)),
            ['interview_updated'],
        )
        self.login(self.colleague)
        refused = self.client.patch(
            reverse('employer-interview', args=[interview_id]), {'note': 'x'}, format='json'
        )
        self.assertEqual(refused.status_code, 404)

    def test_calendar_email_reaches_interviewers_and_cancel_sends_cancel(self):
        enable_email_notifications()
        interview_id = self.schedule().data['public_id']
        interview = InterviewAppointment.objects.get(public_id=interview_id)

        mail.outbox.clear()
        self.assertEqual(send_interview_calendar(interview), 3)
        self.assertIn('METHOD:PUBLISH', mail.outbox[0].attachments[0][1])

        cancelled = interview_ics(interview, cancelled=True)
        self.assertIn('METHOD:CANCEL', cancelled)
        self.assertIn('SEQUENCE:1', cancelled)
        self.assertIn(f'UID:{interview_id}@procv', cancelled)

    def test_ics_download_for_both_sides(self):
        interview_id = self.schedule().data['public_id']

        recruiter = self.client.get(reverse('employer-interview-ics', args=[interview_id]))
        self.assertEqual(recruiter.status_code, 200)
        self.assertEqual(recruiter['Content-Type'], 'text/calendar; charset=utf-8')

        self.login(self.candidate)
        mine = self.client.get(reverse('candidate-interview-ics', args=[interview_id]))
        self.assertIn(b'BEGIN:VEVENT', mine.content)
        self.login(self.outsider)
        self.assertEqual(
            self.client.get(reverse('employer-interview-ics', args=[interview_id])).status_code,
            404,
        )

    def test_candidate_lists_upcoming_and_past_interviews(self):
        interview_id = self.schedule().data['public_id']
        self.login(self.candidate)

        upcoming = self.client.get(reverse('candidate-interviews'))
        past = self.client.get(reverse('candidate-interviews'), {'when': 'past'})

        self.assertEqual([row['public_id'] for row in upcoming.data], [interview_id])
        self.assertTrue(upcoming.data[0]['actions']['respond'])
        self.assertEqual(upcoming.data[0]['company']['name'], 'Connect Co')
        self.assertEqual(past.data, [])

    def test_application_lists_show_the_next_interview(self):
        interview_id = self.schedule().data['public_id']

        recruiter = self.client.get(reverse('recruiter-application-list'))
        row = recruiter.data['results'][0]
        self.assertEqual(row['next_interview']['public_id'], interview_id)
        self.assertEqual(row['next_interview']['display_status'], 'awaiting')

        self.login(self.candidate)
        applied = self.client.get(reverse('candidate-application-list-create'))
        rows = applied.data['results'] if isinstance(applied.data, dict) else applied.data
        self.assertEqual(rows[0]['next_interview']['public_id'], interview_id)

    def test_calendar_query_count_is_flat(self):
        self.schedule()

        def count():
            with CaptureQueriesContext(connection) as queries:
                self.assertEqual(self.calendar(self.recruiter).status_code, 200)
            return len(queries)

        one = count()
        for days in (5, 6, 7):
            job = self.make_job(f'Job {days}')
            application = self.apply(self.candidate, job)
            self.schedule(application=application.public_id, starts_at=_at(days=days))
        self.assertEqual(count(), one)
