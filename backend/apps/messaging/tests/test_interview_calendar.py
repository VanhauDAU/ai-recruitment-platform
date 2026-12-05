"""Trang lịch phỏng vấn (ADR-0035, ADR-0045): quyền xem, đặt lịch, người chấm theo email, .ics."""

from datetime import timedelta

from django.core import mail
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.applications.models import ApplicationReviewLink
from apps.candidates.models import CandidateNotification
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
        self.assertEqual(response.data['reviewers'], [])
        conversation = Conversation.objects.get(job=self.job, candidate=self.candidate)
        self.assertEqual(response.data['conversation_public_id'], conversation.public_id)
        self.assertTrue(conversation.messages.filter(kind='interview').exists())
        self.application.refresh_from_db()
        self.assertEqual(self.application.status, 'interviewed')

    def test_scheduling_invites_reviewers_by_email(self):
        enable_email_notifications()
        mail.outbox.clear()

        response = self.schedule(reviewers=[{'name': 'Sếp C', 'email': 'Sep.C@Partner.vn'}])

        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(
            response.data['reviewers'],
            [{'name': 'Sếp C', 'email': 'sep.c@partner.vn', 'reviewed': False}],
        )
        link = ApplicationReviewLink.objects.get()
        self.assertEqual(link.interview.public_id, response.data['public_id'])
        self.assertEqual(link.pending_email, 'invited')
        self.assertNotIn('sep.c@partner.vn', [message.to[0] for message in mail.outbox])

        self.login(self.candidate)
        with self.captureOnCommitCallbacks(execute=True):
            accepted = self.client.post(
                reverse('candidate-interview-respond', args=[response.data['public_id']]),
                {'action': 'accept'},
                format='json',
            )

        self.assertEqual(accepted.status_code, 200, accepted.data)
        invite = next(message for message in mail.outbox if message.to == ['sep.c@partner.vn'])
        self.assertIn('https://meet.example.com/abc', invite.body)
        self.assertEqual(invite.attachments[0][0], 'phong-van.ics')
        link.refresh_from_db()
        self.assertEqual(link.pending_email, '')
        self.assertIsNotNone(link.emailed_at)

    def test_reviewer_email_must_be_well_formed(self):
        for email, hint in (
            ('sep@gmial.com', 'sep@gmail.com'),
            ('sep..c@partner.vn', 'định dạng'),
            ('sep@partner', 'định dạng'),
        ):
            refused = self.schedule(reviewers=[{'name': 'Sếp', 'email': email}])
            self.assertEqual(refused.status_code, 400)
            self.assertIn(hint, str(refused.data['reviewers']))
        self.assertEqual(
            self.schedule(reviewers=[{'name': 'Tôi', 'email': self.recruiter.email}]).status_code,
            400,
        )
        self.assertFalse(ApplicationReviewLink.objects.exists())

    def test_organizer_and_other_hr_see_different_detail(self):
        self.schedule(reviewers=[{'name': 'Sếp C', 'email': 'sep.c@partner.vn'}])

        mine = self.calendar(self.recruiter)
        self.assertEqual(mine.status_code, 200, mine.data)
        self.assertEqual(mine.data[0]['candidate']['email'], self.candidate.email)
        self.assertTrue(mine.data[0]['actions']['reschedule'])

        self.assertEqual(self.calendar(self.colleague).data, [])
        other = self.calendar(self.colleague, scope='company').data[0]
        self.assertEqual(other['access'], 'company')
        self.assertIsNone(other['candidate']['email'])
        self.assertIsNone(other['application_public_id'])
        self.assertIsNone(other['conversation_public_id'])
        self.assertEqual(other['reviewers'][0]['name'], 'Sếp C')
        self.assertIsNone(other['reviewers'][0]['email'])
        self.assertFalse(any(other['actions'].values()))

        self.assertEqual(self.calendar(self.outsider, scope='company').data, [])
        by_reviewer = self.calendar(self.colleague, reviewer_email='SEP.C@partner.vn').data
        self.assertEqual([row['public_id'] for row in by_reviewer], [other['public_id']])
        self.assertEqual(self.calendar(self.colleague, reviewer_email='ai@partner.vn').data, [])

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
        self.assertTrue(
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
        self.assertTrue(clash.data[0]['includes_me'])
        self.assertEqual(clash.data[0]['reviewers'], [])
        self.assertNotIn('candidate', clash.data[0])
        self.assertEqual(free.data, [])

    def test_two_hr_booking_the_same_reviewer_get_a_company_wide_warning(self):
        """HR A (tin 1) và HR B (tin 2) cùng xếp Sếp C lúc 9:00: HR B được cảnh báo."""
        start = timezone.now() + timedelta(days=2)
        self.schedule(
            starts_at=start.isoformat(),
            reviewers=[{'name': 'Sếp C', 'email': 'sep.c@partner.vn'}],
        )
        self.login(self.colleague)

        clash = self.client.get(
            reverse('employer-interview-conflicts'),
            {
                'starts_at': start.isoformat(),
                'duration_minutes': 60,
                'reviewers': 'SEP.C@partner.vn,other@partner.vn',
            },
        )

        self.assertEqual(len(clash.data), 1)
        self.assertFalse(clash.data[0]['includes_me'])
        self.assertEqual(clash.data[0]['reviewers'], ['Sếp C'])
        self.assertEqual(clash.data[0]['organizer'], 'HR')
        self.assertEqual(clash.data[0]['job_title'], self.job.title)
        self.assertNotIn('candidate', clash.data[0])
        self.login(self.outsider)
        elsewhere = self.client.get(
            reverse('employer-interview-conflicts'),
            {'starts_at': start.isoformat(), 'reviewers': 'sep.c@partner.vn'},
        )
        self.assertEqual(elsewhere.data, [])

    def test_editing_the_place_notifies_and_bumps_the_calendar(self):
        interview_id = self.schedule().data['public_id']
        CandidateNotification.objects.all().delete()

        response = self.client.patch(
            reverse('employer-interview', args=[interview_id]),
            {'meeting_url': 'https://meet.example.com/new'},
            format='json',
        )

        self.assertEqual(response.status_code, 200, response.data)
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

    def test_internal_note_reaches_the_team_but_never_the_candidate(self):
        created = self.schedule(note='Mang theo CCCD', internal_note='Hỏi sâu System Design')
        self.assertEqual(created.data['internal_note'], 'Hỏi sâu System Design')
        interview_id = created.data['public_id']
        edited = self.client.patch(
            reverse('employer-interview', args=[interview_id]),
            {'internal_note': 'Hỏi sâu Kafka'},
            format='json',
        )
        self.assertEqual(edited.status_code, 200, edited.data)
        self.assertEqual(
            self.calendar(self.colleague, scope='company').data[0]['internal_note'],
            'Hỏi sâu Kafka',
        )
        conversation_id = created.data['conversation_public_id']
        self.login(self.recruiter)
        recruiter_card = self.client.get(
            reverse('employer-conversation-messages', args=[conversation_id])
        ).data
        self.assertIn('Hỏi sâu Kafka', str(recruiter_card))

        self.login(self.candidate)
        seen = [
            self.client.get(reverse('candidate-interviews')).data,
            self.client.get(
                reverse('candidate-conversation-messages', args=[conversation_id])
            ).data,
            self.client.get(reverse('candidate-interview-ics', args=[interview_id])).content,
        ]
        self.assertIn('Mang theo CCCD', str(seen[0]))
        for payload in seen:
            self.assertNotIn(
                'Kafka', str(payload) if not isinstance(payload, bytes) else payload.decode()
            )

    def test_calendar_email_reaches_both_sides_and_cancel_sends_cancel(self):
        enable_email_notifications()
        interview_id = self.schedule().data['public_id']
        interview = InterviewAppointment.objects.get(public_id=interview_id)

        mail.outbox.clear()
        self.assertEqual(send_interview_calendar(interview), 2)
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
