"""Kết thúc sớm và đánh giá theo vòng phỏng vấn (ADR-0042)."""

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
                'interviewers': [self.colleague.public_id],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.itv = response.data['public_id']

    # Tiện ích ---------------------------------------------------------------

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

    # Kết thúc sớm -----------------------------------------------------------

    def test_an_interviewer_ends_the_round_early_and_others_are_asked_to_score(self):
        self.start()

        response = self.post(self.colleague, 'employer-interview-end')

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['display_status'], InterviewDisplay.DONE)
        self.assertTrue(response.data['ended_early'])
        self.assertTrue(response.data['actions']['review'])
        interview = self.interview()
        self.assertEqual(interview.ended_by, self.colleague)
        self.application.refresh_from_db()
        # Mốc chờ kết quả của hồ sơ theo giờ kết thúc thật, nên được ra kết quả ngay.
        self.assertEqual(self.application.interview_ended_at, interview.ended_at)
        self.assertTrue(self.requests_for(self.recruiter).exists())
        self.assertFalse(self.requests_for(self.colleague).exists())
        self.login(self.recruiter)
        mine = self.client.get(reverse('employer-interviews'), {'interview': self.itv}).data[0]
        self.assertTrue(mine['actions']['decide'])
        # Thẻ chat của hai bên được cập nhật qua socket.
        self.assertIn('chat.message.updated', [e['type'] for e in self.events(self.candidate)])

    def test_only_a_running_accepted_round_can_be_ended_once(self):
        self.assertEqual(self.post(self.recruiter, 'employer-interview-end').status_code, 400)
        self.start()
        self.assertEqual(self.post(self.recruiter, 'employer-interview-end').status_code, 200)
        self.assertEqual(self.post(self.recruiter, 'employer-interview-end').status_code, 400)

    def test_non_members_and_outsiders_cannot_end(self):
        self.start()
        # Đồng nghiệp không dự buổi (kể cả đã nhận link chấm) không thấy buổi trên lịch.
        self.assertEqual(self.post(self.lead, 'employer-interview-end').status_code, 404)
        self.assertEqual(self.post(self.outsider, 'employer-interview-end').status_code, 404)
        self.assertIsNone(self.interview().ended_at)

    # Chấm --------------------------------------------------------------------

    def test_scoring_opens_when_the_round_starts_and_each_member_has_one_card(self):
        self.assertEqual(self.score(self.colleague).status_code, 400)
        # Người phỏng vấn ghi phiếu ngay trong buổi, không phải chờ buổi kết thúc.
        self.start()

        first = self.score(self.colleague)
        again = self.score(self.colleague, recommendation='strong_yes')

        self.assertEqual(first.status_code, 200, first.data)
        self.assertEqual(again.data['recommendation'], 'strong_yes')
        self.assertEqual(ApplicationReview.objects.filter(interview__public_id=self.itv).count(), 1)
        submitted = EmployerNotification.objects.filter(
            recipient=self.recruiter, event_type='interview_review_submitted'
        )
        self.assertEqual(submitted.count(), 1)
        # Bấm thông báo mở chi tiết đánh giá của đúng vòng này.
        self.assertTrue(submitted.get().action_path.endswith(f'&tab=reviews&stage={self.itv}'))
        self.assertEqual(self.score(self.outsider).status_code, 404)

    def test_interviewers_see_other_cards_only_after_sending_their_own(self):
        self.finish()
        self.score(self.recruiter, recommendation='no')

        before = self.board(self.colleague).data
        self.assertEqual(before['results'], [])
        self.assertEqual(before['hidden_count'], 1)
        self.assertEqual(
            [(m['name'], m['reviewed']) for m in before['members']], [('HR', True), ('Lan', False)]
        )
        self.assertEqual(before['links'], [])

        self.score(self.colleague)
        after = self.board(self.colleague).data
        self.assertEqual(after['summary']['total'], 2)
        self.assertEqual(after['mine']['recommendation'], 'yes')
        self.assertEqual(self.board(self.recruiter).data['summary']['by_recommendation']['no'], 1)

    def test_owner_reads_every_card_but_cannot_score(self):
        owner = User.objects.create_user(email='round-owner@example.com', password='x')
        owner.role = 'employer'
        owner.save(update_fields=['role'])
        make_employer_ready(owner, company=self.company, candidate_data=True)
        owner.recruiter_profile.company_role = 'owner'
        owner.recruiter_profile.save(update_fields=['company_role'])
        self.finish()
        self.score(self.colleague)

        board = self.board(owner)

        self.assertEqual(board.status_code, 200, board.data)
        self.assertEqual(board.data['summary']['total'], 1)
        self.assertFalse(board.data['actions']['review'])
        # Owner chỉ xem: không quản lý người chấm của buổi người khác tổ chức.
        self.assertFalse(board.data['actions']['manage'])
        self.assertEqual(self.score(owner).status_code, 400)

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
        self.assertEqual(self.score(self.colleague).status_code, 400)

    # Mời chấm -----------------------------------------------------------------

    def test_inviting_a_colleague_gives_them_a_personal_link(self):
        invite = {'colleagues': [self.lead.public_id], 'interview': self.itv}
        created = self.link(self.recruiter, reviewer_name='', **invite)
        self.assertEqual(created.status_code, 201, created.data)
        link = ApplicationReviewLink.objects.get()
        self.assertEqual((link.recipient, link.reviewer_name), (self.lead, 'Trưởng nhóm'))
        # Thông báo không chứa token; trang lịch hỏi lại link của người nhận.
        notice = self.requests_for(self.lead).get()
        self.assertNotIn(_token(_url(created)), notice.action_path)
        self.assertIn(f'review_link={link.public_id}', notice.action_path)
        recipient_url = reverse('employer-recipient-review-link', args=[link.public_id])
        self.login(self.lead)
        self.assertEqual(self.client.get(recipient_url).data['url'], _url(created))
        self.login(self.colleague)
        self.assertEqual(self.client.get(recipient_url).status_code, 404)
        # Vòng chưa diễn ra nhưng đã mời người chấm: tab Đánh giá của hồ sơ vẫn hiện vòng này.
        reviews_url = reverse('recruiter-application-reviews', args=[self.application.public_id])
        self.login(self.recruiter)
        self.assertEqual(self.client.get(reviews_url).data['invited_rounds'], [self.itv])
        # Mời lại cùng người, cùng vòng: dùng lại link, không báo lần nữa.
        again = self.link(self.recruiter, reviewer_name='', **invite)
        self.assertFalse(again.data['results'][0]['created'])
        self.assertEqual(ApplicationReviewLink.objects.count(), 1)
        self.assertEqual(self.requests_for(self.lead).count(), 1)
        # Vòng chưa kết thúc: chưa nhập thay được, nhưng người tổ chức vẫn sao chép/nhắc link.
        board = self.board(self.recruiter).data
        self.assertEqual(
            (board['actions']['manage'], board['actions']['proxy_review']), (True, False)
        )
        self.assertEqual(board['links'][0]['url'], _url(created))
        # Người phỏng vấn của vòng chấm trong ProCV, không nhận link; người công ty khác bị từ chối.
        for user in (self.colleague, self.outsider):
            refused = self.link(self.recruiter, reviewer_name='', colleagues=[user.public_id])
            self.assertEqual(refused.status_code, 400, user.email)
        # Chấm qua link sau buổi; không có quyền mở buổi trên lịch.
        self.finish()
        self.client.credentials()
        public = reverse('public-application-review', args=[_token(_url(created))])
        self.assertEqual(self.client.put(public, SCORE, format='json').status_code, 200)
        self.assertEqual(self.board(self.recruiter).data['summary']['total'], 1)
        self.login(self.lead)
        opened = self.client.get(reverse('employer-interviews'), {'interview': self.itv})
        self.assertEqual(opened.data, [])

    def test_an_outside_email_of_a_colleague_invites_that_colleague(self):
        created = self.link(self.recruiter, reviewer_name='Ai đó', email='ROUND-LEAD@example.com')
        self.assertEqual(created.status_code, 201, created.data)
        link = ApplicationReviewLink.objects.get()
        self.assertEqual((link.recipient, link.reviewer_name), (self.lead, 'Trưởng nhóm'))
        self.assertEqual(self.requests_for(self.lead).count(), 1)
        # Cùng người vừa chọn trong danh sách vừa nhập email: một link, dùng lại link cũ.
        again = self.link(self.recruiter, colleagues=[self.lead.public_id], email=self.lead.email)
        self.assertEqual(len(again.data['results']), 1, again.data)
        self.assertFalse(again.data['results'][0]['created'])
        # Người phỏng vấn của vòng nhập dưới dạng người ngoài vẫn bị từ chối.
        refused = self.link(self.recruiter, email=self.colleague.email)
        self.assertEqual(refused.status_code, 400)
        self.assertEqual(ApplicationReviewLink.objects.count(), 1)

    def test_a_colleague_reviews_the_profile_before_any_round(self):
        self.login(self.recruiter)
        created = self.client.post(
            reverse('recruiter-application-review-links', args=[self.application.public_id]),
            {'colleagues': [self.lead.public_id, self.colleague.public_id]},
            format='json',
        )
        self.assertEqual(created.status_code, 201, created.data)
        links = ApplicationReviewLink.objects.filter(interview__isnull=True)
        self.assertEqual({link.recipient for link in links}, {self.lead, self.colleague})
        self.assertTrue(
            EmployerNotification.objects.filter(
                recipient=self.lead, event_type='application_review_requested'
            ).exists()
        )

    def test_a_link_lets_someone_without_an_account_score_the_round(self):
        enable_email_notifications()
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

        # Trước buổi chỉ đọc được CV, kèm tên vòng; chấm được từ giờ bắt đầu, phiếu tính vào vòng.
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
        # Buổi đang diễn ra: chưa nhắc được người giữ link, chỉ nhắc sau khi buổi kết thúc.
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

        self.assertTrue(send_review_link_email(link.pk, reminder=True))
        self.assertIn(_token(_url(created)), mail.outbox[-1].body)

    @override_settings(EMAIL_SKIP_RESERVED_DOMAINS=True)
    def test_unroutable_reviewer_address_is_not_stamped_as_emailed(self):
        enable_email_notifications()
        self.link(self.recruiter, reviewer_name='Anh Tuấn', email='lead@demo.local')
        link = ApplicationReviewLink.objects.get()

        self.assertFalse(send_review_link_email(link.pk))
        self.assertFalse(send_review_link_email(link.pk, reminder=True))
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
        # Người phỏng vấn và người ngoài không có hồ sơ: không thấy (404).
        self.assertEqual(self.link(self.colleague).status_code, 404)
        self.assertEqual(self.link(self.outsider).status_code, 404)
        self.assertEqual(self.link(self.recruiter, interview='itv_khong_co').status_code, 400)
        for _ in range(10):
            self.assertEqual(self.link(self.recruiter).status_code, 201)
        self.assertEqual(self.link(self.recruiter).status_code, 400)
        InterviewAppointment.objects.filter(public_id=self.itv).update(status='cancelled')
        ApplicationReviewLink.objects.update(revoked_at=timezone.now())
        self.assertEqual(self.link(self.recruiter).status_code, 400)

    # Nhắc ----------------------------------------------------------------------

    def test_background_asks_once_when_the_round_ends_then_reminds_once(self):
        self.finish()
        now = timezone.now()

        self.assertEqual(send_interview_review_requests(now), 1)
        self.assertEqual(send_interview_review_requests(now), 0)
        self.assertEqual(self.requests_for(self.colleague).count(), 1)
        self.assertEqual(self.requests_for(self.recruiter).count(), 1)

        self.score(self.recruiter)
        later = now + timedelta(hours=25)
        with patch('django.utils.timezone.now', return_value=later):
            self.assertEqual(send_interview_review_requests(later), 1)
            self.assertEqual(send_interview_review_requests(later), 0)
        # Người tổ chức đã chấm nên không bị nhắc; đồng nghiệp chưa chấm được nhắc một lần.
        self.assertEqual(self.requests_for(self.recruiter).count(), 1)
        self.assertEqual(self.requests_for(self.colleague).count(), 2)

    def test_old_rounds_are_not_asked_after_deploy(self):
        InterviewAppointment.objects.filter(public_id=self.itv).update(
            status='accepted', starts_at=timezone.now() - timedelta(days=3)
        )
        self.assertEqual(send_interview_review_requests(), 0)
        self.assertFalse(self.requests_for(self.colleague).exists())

    def test_manual_reminder_waits_24_hours(self):
        self.finish()
        self.score(self.recruiter)
        remind = {'member': self.colleague.public_id}

        self.assertEqual(
            self.post(self.recruiter, 'employer-interview-review-remind', remind).status_code, 204
        )
        self.assertEqual(
            self.post(self.recruiter, 'employer-interview-review-remind', remind).status_code, 400
        )
        self.score(self.colleague)
        self.assertEqual(
            self.post(
                self.recruiter, 'employer-interview-review-remind', {'member': 'nobody'}
            ).status_code,
            404,
        )

    # Dữ liệu và hiệu năng --------------------------------------------------------

    def test_deleting_the_application_removes_round_cards(self):
        self.finish()
        self.score(self.colleague)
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
                    'interviewers': [self.colleague.public_id],
                },
                format='json',
            )
        three, rows = count()
        self.assertEqual(len(rows), 3)
        self.assertEqual(one, three)

    # Người phỏng vấn đọc CV -------------------------------------------------

    def test_interview_members_read_the_cv_but_cannot_download_it(self):
        snapshot = reverse('recruiter-application-snapshot', args=[self.application.public_id])
        profile = reverse('recruiter-application-cv-profile', args=[self.application.public_id])
        self.login(self.colleague)
        calendar = self.client.get(reverse('employer-interviews'), {'interview': self.itv}).data[0]
        self.assertEqual(calendar['application_public_id'], self.application.public_id)

        self.assertEqual(self.client.get(snapshot).status_code, 200)
        self.assertEqual(self.client.get(profile).status_code, 200)
        file_url = reverse('recruiter-application-cv-file', args=[self.application.public_id])
        self.assertEqual(self.client.get(file_url, {'download': 1}).status_code, 403)
        # Mở CV của người phỏng vấn không tính là NTD đã xem hồ sơ.
        self.application.refresh_from_db()
        status_before = self.application.status
        self.login(self.colleague)
        self.client.get(snapshot)
        self.application.refresh_from_db()
        self.assertEqual(self.application.status, status_before)

        # Đồng nghiệp ngoài vòng (đọc CV qua link chấm), công ty khác và vòng đã hủy thì không.
        for user in (self.lead, self.outsider):
            self.login(user)
            self.assertEqual(self.client.get(snapshot).status_code, 404)
        InterviewAppointment.objects.filter(public_id=self.itv).update(status='cancelled')
        self.login(self.colleague)
        self.assertEqual(self.client.get(snapshot).status_code, 404)
        self.assertEqual(self.client.get(profile).status_code, 404)
