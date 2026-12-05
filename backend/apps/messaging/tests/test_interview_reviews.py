"""Kết thúc sớm và đánh giá theo vòng phỏng vấn (ADR-0042, ADR-0045): người phụ trách chấm
trong ProCV, mọi người khác chấm qua link email."""

from datetime import timedelta
from unittest.mock import patch

from django.core import mail
from django.db import connection
from django.test import override_settings
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.applications.models import ApplicationReview, ApplicationReviewLink
from apps.applications.services import delete_recruiter_applications, send_review_link_email
from apps.employers.models import EmployerNotification
from apps.employers.tests.factories import make_employer_ready
from apps.jobs.tests.factories import enable_email_notifications

from ..domain import InterviewDisplay
from ..models import InterviewAppointment
from ..services import send_interview_review_requests
from .factories import ConnectFixture, User

SCORE = {'recommendation': 'yes', 'rating': 4, 'strengths': 'Tư duy tốt', 'concerns': ''}


def _token(url):
    return url.rstrip('/').rsplit('/', 1)[-1]


def _url(response):
    """URL link chấm của người nhận đầu tiên trong kết quả "Mời đánh giá"."""
    return response.data['results'][0]['url']


class InterviewRoundReviewTests(ConnectFixture, APITestCase):
    def setUp(self):
        super().setUp()
        self.colleague = User.objects.create_user(
            email='round-colleague@example.com', password='x', role='employer', full_name='Lan'
        )
        make_employer_ready(self.colleague, company=self.company, candidate_data=True)
        self.lead = User.objects.create_user(
            email='round-lead@example.com', password='x', role='employer', full_name='Trưởng nhóm'
        )
        make_employer_ready(self.lead, company=self.company, candidate_data=True)
        self.login(self.recruiter)
        response = self.client.post(
            reverse('employer-interviews'),
            {
                'application': self.application.public_id,
                'round_name': 'Vòng kỹ thuật',
                'starts_at': (timezone.now() + timedelta(days=2)).isoformat(),
                'duration_minutes': 60,
                'mode': 'online',
                'meeting_url': 'https://meet.example.com/abc',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.itv = response.data['public_id']

    def interview(self):
        return InterviewAppointment.objects.get(public_id=self.itv)

    def start(self, minutes_ago=10):
        """Ứng viên đã nhận và buổi đang diễn ra."""
        InterviewAppointment.objects.filter(public_id=self.itv).update(
            status='accepted', starts_at=timezone.now() - timedelta(minutes=minutes_ago)
        )

    def finish(self):
        self.start(minutes_ago=90)

    def post(self, user, name, data=None, *args):
        self.login(user)
        return self.client.post(reverse(name, args=[self.itv, *args]), data or {}, format='json')

    def link(self, user, **data):
        """Link chấm vòng: cùng API "Mời đánh giá" của hồ sơ, kèm `interview`."""
        self.login(user)
        return self.client.post(
            reverse('recruiter-application-review-links', args=[self.application.public_id]),
            {'reviewer_name': 'Tuấn', 'interview': self.itv, **data},
            format='json',
        )

    def board(self, user):
        self.login(user)
        return self.client.get(reverse('employer-interview-reviews', args=[self.itv]))

    def score(self, user, **overrides):
        self.login(user)
        return self.client.put(
            reverse('employer-interview-review-mine', args=[self.itv]),
            {**SCORE, **overrides},
            format='json',
        )

    def requests_for(self, user):
        return EmployerNotification.objects.filter(
            recipient=user, event_type='interview_review_requested'
        )

    def test_the_organizer_ends_the_round_early(self):
        self.start()

        response = self.post(self.recruiter, 'employer-interview-end')

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['display_status'], InterviewDisplay.DONE)
        self.assertTrue(response.data['ended_early'])
        self.assertTrue(response.data['actions']['review'])
        self.assertTrue(response.data['actions']['decide'])
        interview = self.interview()
        self.assertEqual(interview.ended_by, self.recruiter)
        self.application.refresh_from_db()
        self.assertEqual(self.application.interview_ended_at, interview.ended_at)
        self.assertIn('chat.message.updated', [e['type'] for e in self.events(self.candidate)])

    def test_only_a_running_accepted_round_can_be_ended_once(self):
        self.assertEqual(self.post(self.recruiter, 'employer-interview-end').status_code, 400)
        self.start()
        self.assertEqual(self.post(self.recruiter, 'employer-interview-end').status_code, 200)
        self.assertEqual(self.post(self.recruiter, 'employer-interview-end').status_code, 400)

    def test_other_hr_and_outsiders_cannot_end(self):
        self.start()
        self.assertEqual(self.post(self.colleague, 'employer-interview-end').status_code, 400)
        self.assertEqual(self.post(self.outsider, 'employer-interview-end').status_code, 404)
        self.assertIsNone(self.interview().ended_at)

    def test_scoring_opens_when_the_round_starts_and_only_the_organizer_scores_in_procv(self):
        self.assertEqual(self.score(self.recruiter).status_code, 400)
        self.start()

        first = self.score(self.recruiter)
        again = self.score(self.recruiter, recommendation='strong_yes')

        self.assertEqual(first.status_code, 200, first.data)
        self.assertEqual(again.data['recommendation'], 'strong_yes')
        self.assertEqual(ApplicationReview.objects.filter(interview__public_id=self.itv).count(), 1)
        self.assertEqual(self.score(self.colleague).status_code, 400)
        self.assertEqual(self.score(self.outsider).status_code, 404)

    def test_other_hr_reads_every_card_but_cannot_score_or_manage(self):
        owner = User.objects.create_user(email='round-owner@example.com', password='x')
        owner.role = 'employer'
        owner.save(update_fields=['role'])
        make_employer_ready(owner, company=self.company, candidate_data=True)
        owner.recruiter_profile.company_role = 'owner'
        owner.recruiter_profile.save(update_fields=['company_role'])
        self.link(self.recruiter, email='tuan@partner.vn')
        self.finish()
        self.score(self.recruiter)

        for user in (owner, self.colleague):
            board = self.board(user)
            self.assertEqual(board.status_code, 200, board.data)
            self.assertEqual(board.data['summary']['total'], 1)
            self.assertEqual(board.data['links'], [])
            self.assertFalse(board.data['actions']['review'])
            self.assertFalse(board.data['actions']['manage'])
            self.assertNotIn('members', board.data)
            self.assertEqual(self.score(user).status_code, 400)

    def test_hr_enters_a_card_on_behalf_of_someone(self):
        self.finish()
        created = self.post(
            self.recruiter, 'employer-interview-reviews', {**SCORE, 'reviewer_name': 'Anh Tuấn'}
        )
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(created.data['source'], 'proxy')
        self.assertEqual(created.data['reviewer_name'], 'Anh Tuấn')
        refused = self.post(
            self.colleague, 'employer-interview-reviews', {**SCORE, 'reviewer_name': 'X'}
        )
        self.assertEqual(refused.status_code, 403)

        self.login(self.recruiter)
        url = reverse('employer-interview-review', args=[self.itv, created.data['id']])
        edited = self.client.patch(
            url, {**SCORE, 'reviewer_name': 'Anh Tuấn', 'recommendation': 'no'}, format='json'
        )
        self.assertEqual(edited.data['recommendation'], 'no')
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(ApplicationReview.objects.exists())

    def test_a_decided_application_closes_scoring(self):
        self.finish()
        self.application.status = 'accepted'
        self.application.save(update_fields=['status'])
        self.assertEqual(self.score(self.recruiter).status_code, 400)

    def test_anyone_else_scores_through_one_email_link_per_round(self):
        created = self.link(
            self.recruiter, reviewer_name='Lan', email='ROUND-COLLEAGUE@example.com'
        )
        self.assertEqual(created.status_code, 201, created.data)
        link = ApplicationReviewLink.objects.get()
        self.assertEqual((link.email, link.reviewer_name), (self.colleague.email, 'Lan'))
        self.assertFalse(EmployerNotification.objects.filter(recipient=self.colleague).exists())

        again = self.link(self.recruiter, reviewer_name='Chị Lan', email=self.colleague.email)
        self.assertFalse(again.data['results'][0]['created'])
        self.assertEqual(ApplicationReviewLink.objects.count(), 1)
        for email in (self.recruiter.email, self.candidate.email, 'lan@gmial.com', 'lan@'):
            self.assertEqual(self.link(self.recruiter, email=email).status_code, 400, email)
        self.assertEqual(ApplicationReviewLink.objects.count(), 1)

        reviews_url = reverse('recruiter-application-reviews', args=[self.application.public_id])
        self.login(self.recruiter)
        self.assertEqual(self.client.get(reviews_url).data['invited_rounds'], [self.itv])
        board = self.board(self.recruiter).data
        self.assertEqual(
            (board['actions']['manage'], board['actions']['proxy_review']), (True, False)
        )
        self.assertEqual(board['links'][0]['url'], _url(created))
        self.finish()
        self.client.credentials()
        public = reverse('public-application-review', args=[_token(_url(created))])
        self.assertEqual(self.client.put(public, SCORE, format='json').status_code, 200)
        self.assertEqual(self.board(self.recruiter).data['summary']['total'], 1)

    def test_screening_links_need_no_round(self):
        self.login(self.recruiter)
        created = self.client.post(
            reverse('recruiter-application-review-links', args=[self.application.public_id]),
            {
                'outsiders': [
                    {'name': 'Trưởng nhóm', 'email': 'lead@partner.vn'},
                    {'name': 'Lan', 'email': self.colleague.email},
                ]
            },
            format='json',
        )
        self.assertEqual(created.status_code, 201, created.data)
        links = ApplicationReviewLink.objects.filter(interview__isnull=True)
        self.assertEqual({link.email for link in links}, {'lead@partner.vn', self.colleague.email})

    def test_a_link_lets_someone_without_an_account_score_the_round(self):
        enable_email_notifications()
        # Vòng đã được ứng viên nhận: email mời đi ngay (vòng chưa nhận thì chờ, xem lịch).
        InterviewAppointment.objects.filter(public_id=self.itv).update(status='accepted')
        with self.captureOnCommitCallbacks(execute=True):
            created = self.link(self.recruiter, reviewer_name='Anh Tuấn', email='Lead@Example.com')
        self.assertEqual(created.status_code, 201, created.data)
        link = ApplicationReviewLink.objects.get()
        self.assertEqual(link.interview.public_id, self.itv)
        self.assertEqual(link.email, 'lead@example.com')
        self.assertEqual(link.expires_at, self.interview().ends_at + timedelta(days=7))
        sent = [item for item in mail.outbox if item.to == ['lead@example.com']]
        self.assertEqual(len(sent), 1)
        self.assertIn(_token(_url(created)), sent[0].body)
        self.assertIsNotNone(ApplicationReviewLink.objects.get().emailed_at)

        self.client.credentials()
        public = reverse('public-application-review', args=[_token(_url(created))])
        page = self.client.get(public)
        self.assertEqual(page.data['interview']['round_name'], 'Vòng kỹ thuật')
        self.assertFalse(page.data['interview']['started'])
        self.assertFalse(page.data['interview']['can_review'])
        self.assertEqual(self.client.put(public, SCORE, format='json').status_code, 400)
        self.assertFalse(ApplicationReview.objects.exists())
        self.start()
        self.assertTrue(self.client.get(public).data['interview']['started'])
        self.assertTrue(self.client.get(public).data['interview']['can_review'])
        self.login(self.recruiter)
        remind = reverse(
            'recruiter-application-review-link-remind',
            args=[self.application.public_id, ApplicationReviewLink.objects.get().public_id],
        )
        self.assertEqual(self.client.post(remind).status_code, 400)
        self.client.credentials()
        self.assertEqual(self.client.put(public, SCORE, format='json').status_code, 200)
        board = self.board(self.recruiter).data
        self.assertEqual(board['summary']['total'], 1)
        self.assertEqual(board['results'][0]['source'], 'link')
        self.assertTrue(board['links'][0]['has_review'])

    def test_a_reminder_resends_the_same_link(self):
        enable_email_notifications()
        created = self.link(self.recruiter, reviewer_name='Anh Tuấn', email='lead@example.com')
        link = ApplicationReviewLink.objects.get()

        self.assertTrue(send_review_link_email(link.pk, kind='reminder'))
        self.assertIn(_token(_url(created)), mail.outbox[-1].body)

    @override_settings(EMAIL_SKIP_RESERVED_DOMAINS=True)
    def test_unroutable_reviewer_address_is_not_stamped_as_emailed(self):
        enable_email_notifications()
        self.link(self.recruiter, reviewer_name='Anh Tuấn', email='lead@demo.local')
        link = ApplicationReviewLink.objects.get()

        self.assertFalse(send_review_link_email(link.pk))
        self.assertFalse(send_review_link_email(link.pk, kind='reminder'))
        link.refresh_from_db()
        self.assertEqual((link.emailed_at, link.reminded_at), (None, None))
        self.assertFalse([item for item in mail.outbox if item.to == ['lead@demo.local']])

    def test_rescheduling_moves_links_and_cancelling_revokes(self):
        self.assertEqual(self.link(self.recruiter).status_code, 201)
        self.login(self.recruiter)
        moved = self.client.post(
            reverse('employer-interviews'),
            {
                'application': self.application.public_id,
                'starts_at': (timezone.now() + timedelta(days=3)).isoformat(),
                'duration_minutes': 60,
                'mode': 'online',
                'meeting_url': 'https://meet.example.com/abc',
                'replaces': self.itv,
            },
            format='json',
        )
        self.assertEqual(moved.status_code, 201, moved.data)
        new = InterviewAppointment.objects.get(public_id=moved.data['public_id'])
        link = ApplicationReviewLink.objects.get()
        self.assertEqual(link.interview, new)
        self.assertEqual(link.expires_at, new.ends_at + timedelta(days=7))

        self.client.post(reverse('employer-interview-cancel', args=[new.public_id]), {})
        link.refresh_from_db()
        self.assertIsNotNone(link.revoked_at)

    def test_only_the_organizer_creates_round_links_while_the_round_is_open(self):
        self.assertEqual(self.link(self.colleague).status_code, 404)
        self.assertEqual(self.link(self.outsider).status_code, 404)
        self.assertEqual(self.link(self.recruiter, interview='itv_khong_co').status_code, 400)
        for _ in range(10):
            self.assertEqual(self.link(self.recruiter).status_code, 201)
        self.assertEqual(self.link(self.recruiter).status_code, 400)
        InterviewAppointment.objects.filter(public_id=self.itv).update(status='cancelled')
        ApplicationReviewLink.objects.update(revoked_at=timezone.now())
        self.assertEqual(self.link(self.recruiter).status_code, 400)

    def test_background_asks_once_when_the_round_ends_then_reminds_once(self):
        self.finish()
        now = timezone.now()

        self.assertEqual(send_interview_review_requests(now), 1)
        self.assertEqual(send_interview_review_requests(now), 0)
        self.assertEqual(self.requests_for(self.recruiter).count(), 1)
        self.assertFalse(self.requests_for(self.colleague).exists())

        later = now + timedelta(hours=25)
        with patch('django.utils.timezone.now', return_value=later):
            self.assertEqual(send_interview_review_requests(later), 1)
            self.assertEqual(send_interview_review_requests(later), 0)
        self.assertEqual(self.requests_for(self.recruiter).count(), 2)

    def test_old_rounds_are_not_asked_after_deploy(self):
        InterviewAppointment.objects.filter(public_id=self.itv).update(
            status='accepted', starts_at=timezone.now() - timedelta(days=3)
        )
        self.assertEqual(send_interview_review_requests(), 0)
        self.assertFalse(self.requests_for(self.recruiter).exists())

    def test_deleting_the_application_removes_round_cards(self):
        self.finish()
        self.score(self.recruiter)
        self.application.status = 'rejected'
        self.application.save(update_fields=['status'])
        with patch('apps.applications.services.deletion._outcome_announced', return_value=True):
            delete_recruiter_applications(self.recruiter, [self.application.public_id])
        self.assertFalse(ApplicationReview.objects.exists())

    def test_calendar_query_count_stays_flat_with_review_state(self):
        def count():
            self.login(self.recruiter)
            with CaptureQueriesContext(connection) as ctx:
                rows = self.client.get(
                    reverse('employer-interviews'), {'application': self.application.public_id}
                ).data
            return len(ctx.captured_queries), rows

        one, rows = count()
        self.assertEqual(rows[0]['reviews'], {'count': 0, 'mine': False})
        for days in (4, 6):
            self.login(self.recruiter)
            self.client.post(
                reverse('employer-interviews'),
                {
                    'application': self.application.public_id,
                    'starts_at': (timezone.now() + timedelta(days=days)).isoformat(),
                    'duration_minutes': 60,
                    'mode': 'phone',
                    'reviewers': [{'name': 'Tuấn', 'email': f'tuan{days}@partner.vn'}],
                },
                format='json',
            )
        three, rows = count()
        self.assertEqual(len(rows), 3)
        self.assertEqual(one, three)

    def test_only_the_organizer_reads_the_cv_in_procv(self):
        snapshot = reverse('recruiter-application-snapshot', args=[self.application.public_id])
        self.login(self.recruiter)
        self.assertEqual(self.client.get(snapshot).status_code, 200)
        self.login(self.colleague)
        calendar = self.client.get(
            reverse('employer-interviews'), {'interview': self.itv, 'scope': 'company'}
        ).data[0]
        self.assertIsNone(calendar['application_public_id'])
        for user in (self.colleague, self.lead, self.outsider):
            self.login(user)
            self.assertEqual(self.client.get(snapshot).status_code, 404)
