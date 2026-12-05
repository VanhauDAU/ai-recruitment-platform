"""Invite-a-reviewer links: token handling, what the reviewer reads and scorecards."""

from datetime import timedelta
from io import BytesIO
from unittest.mock import patch
from urllib.parse import urlsplit

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from apps.accounts.services import issue_tokens
from apps.cv_templates.tests.factories import fill_cv_for_application, make_published_template
from apps.cvs.models import CvAccessLog, CvVersion
from apps.cvs.services import create_application_snapshot, create_user_cv
from apps.employers.models import Company, EmployerNotification
from apps.employers.tests.factories import make_employer_ready
from apps.jobs.models import Job
from apps.jobs.tests.factories import open_visibility_window
from apps.matching.domain import EXTRACTOR_VERSION, model_version
from apps.matching.models import MatchDocument

from ..models import Application, ApplicationReviewLink


class ApplicationReviewLinkTests(APITestCase):
    def setUp(self):
        users = get_user_model().objects
        self.candidate = users.create_user(
            email='review-candidate@example.com',
            password='password',
            role='candidate',
            email_verified=True,
        )
        self.employer = users.create_user(
            email='review-employer@example.com', password='password', role='employer'
        )
        self.outsider = users.create_user(
            email='review-outsider@example.com', password='password', role='employer'
        )
        company = Company.objects.create(company_name='Review Co', created_by=self.employer)
        make_employer_ready(self.employer, company=company, candidate_data=True)
        other = Company.objects.create(company_name='Other Review Co', created_by=self.outsider)
        make_employer_ready(self.outsider, company=other, candidate_data=True)
        self.job = Job.objects.create(
            posted_by=self.employer,
            company=company,
            title='Data Engineer',
            description='d',
            status=Job.Status.ACTIVE,
            **open_visibility_window(),
        )
        template, _version = make_published_template('Review template')
        cv = create_user_cv(actor=self.candidate, title='Review CV', template=template)
        fill_cv_for_application(cv, self.candidate, full_name='Trần Bình', email='binh@example.com')
        self.application = Application.objects.create(
            candidate=self.candidate,
            job=self.job,
            cv=cv,
            submitted_cv_version=create_application_snapshot(cv, self.candidate),
            submitted_cv_title=cv.title,
            submitted_cv_source=cv.source,
        )
        self.login(self.employer)

    def login(self, user):
        tokens = issue_tokens(user, auth_method='password')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + tokens['access'])

    def url(self, name, *args):
        return reverse(name, args=[self.application.public_id, *args])

    def create_link(self, **payload):
        response = self.client.post(
            self.url('recruiter-application-review-links'),
            {'reviewer_name': 'Anh Giám đốc', 'message': 'Xem giúp em', **payload},
            format='json',
        )
        self.assertEqual(response.status_code, 201, response.data)
        (result,) = response.data['results']
        token = urlsplit(result['url']).path.rsplit('/', 1)[-1]
        return result['link'], token

    def public(self):
        return APIClient()

    def test_short_token_is_derived_and_only_its_hash_is_stored(self):
        link, token = self.create_link()

        stored = ApplicationReviewLink.objects.get(public_id=link['public_id'])
        self.assertEqual(len(token), 12)
        self.assertNotIn(token, (stored.token_hash, stored.token_nonce))
        self.assertEqual(len(stored.token_hash), 64)
        listing = self.client.get(self.url('recruiter-application-review-links'))
        self.assertEqual(listing.data[0]['status'], 'active')
        self.assertTrue(listing.data[0]['url'].endswith(f'/d/{token}'))
        self.client.post(self.url('recruiter-application-review-link-revoke', link['public_id']))
        listing = self.client.get(self.url('recruiter-application-review-links'))
        self.assertIsNone(listing.data[0]['url'])

    def test_the_candidate_cannot_be_invited_by_email(self):
        self.application.contact_email = 'binh.work@example.com'
        self.application.save(update_fields=['contact_email'])
        for email in ('Review-Candidate@example.com', 'binh.work@example.com'):
            response = self.client.post(
                self.url('recruiter-application-review-links'),
                {'reviewer_name': 'Bình', 'email': email},
                format='json',
            )
            self.assertEqual(response.status_code, 400, email)
        self.assertFalse(ApplicationReviewLink.objects.exists())

    def test_several_outsiders_are_invited_at_once_each_with_a_link(self):
        endpoint = self.url('recruiter-application-review-links')
        outsiders = [
            {'name': 'An', 'email': 'an@partner.vn'},
            {'name': 'Bảo', 'email': ''},
            {'name': 'Chi', 'email': 'CHI@partner.vn'},
        ]

        response = self.client.post(endpoint, {'outsiders': outsiders}, format='json')

        self.assertEqual(response.status_code, 201, response.data)
        names = [row['link']['reviewer_name'] for row in response.data['results']]
        self.assertEqual(names, ['An', 'Bảo', 'Chi'])
        self.assertEqual(
            sorted(ApplicationReviewLink.objects.values_list('email', flat=True)),
            ['', 'an@partner.vn', 'chi@partner.vn'],
        )
        duplicate = self.client.post(
            endpoint,
            {'outsiders': [{'name': 'Dũng', 'email': 'd@x.vn'}, {'name': 'D', 'email': 'D@x.vn'}]},
            format='json',
        )
        self.assertEqual(duplicate.status_code, 400)
        self.assertIn('outsiders', duplicate.data)
        self.assertEqual(ApplicationReviewLink.objects.count(), 3)

    def test_one_outsider_email_keeps_one_link_and_is_only_resent_on_request(self):
        endpoint = self.url('recruiter-application-review-links')
        with patch('apps.applications.services.reviews.enqueue_review_link_email') as emailed:
            first = self.client.post(
                endpoint, {'reviewer_name': 'Anh Hùng', 'email': 'hung@partner.vn'}, format='json'
            )
            again = self.client.post(
                endpoint, {'reviewer_name': 'anh hùng', 'email': 'HUNG@partner.vn'}, format='json'
            )
            self.assertEqual(emailed.call_count, 1)
        self.assertTrue(first.data['results'][0]['created'])
        self.assertFalse(again.data['results'][0]['created'])
        self.assertEqual(ApplicationReviewLink.objects.count(), 1)
        link_id = again.data['results'][0]['link']['public_id']

        with patch('apps.applications.services.reviews.enqueue_review_link_email') as emailed:
            sent = self.client.post(self.url('recruiter-application-review-link-send', link_id))
            self.assertEqual(sent.status_code, 204, getattr(sent, 'data', None))
            self.assertEqual(emailed.call_count, 1)

        ApplicationReviewLink.objects.update(emailed_at=timezone.now())
        resent = self.client.post(self.url('recruiter-application-review-link-send', link_id))
        self.assertEqual(resent.status_code, 400)

        # Gợi ý chỉ lấy email đã được xác nhận là thật (đã mở link hoặc đã chấm), để email gõ
        # nhầm không bám mãi trong danh sách.
        contacts = reverse('recruiter-review-contacts')
        self.assertEqual(self.client.get(contacts, {'q': 'hùng'}).data, [])
        ApplicationReviewLink.objects.update(last_opened_at=timezone.now())
        found = self.client.get(contacts, {'q': 'hùng'})
        self.assertEqual([row['email'] for row in found.data], ['hung@partner.vn'])
        self.login(self.outsider)
        self.assertEqual(self.client.get(contacts).data, [])

    def test_legacy_long_token_still_opens(self):
        from ..services.reviews import _derived_token, _token_hash, link_token

        link, _token = self.create_link()
        stored = ApplicationReviewLink.objects.get(public_id=link['public_id'])
        legacy = _derived_token(stored.token_nonce, short=False)
        stored.token_hash = _token_hash(legacy)
        stored.save(update_fields=['token_hash'])

        self.assertEqual(link_token(stored), legacy)
        response = self.public().get(reverse('public-application-review', args=[legacy]))
        self.assertEqual(response.status_code, 200)

    def test_reviewer_sees_the_submitted_cv_and_the_read_is_audited(self):
        _link, token = self.create_link()

        response = self.public().get(reverse('public-application-review', args=[token]))

        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(response.data['has_source_file'])
        submitted = self.application.submitted_cv_version.content_json['personal_info']
        self.assertEqual(response.data['cv']['content_json']['personal_info'], submitted)
        self.assertEqual(response.data['job_title'], 'Data Engineer')
        self.assertTrue(
            CvAccessLog.objects.filter(
                actor_type=CvAccessLog.ActorType.ANONYMOUS,
                access_channel=CvAccessLog.AccessChannel.SHARED_LINK,
            ).exists()
        )

    def uploaded(self, *, consented=True):
        """Turn the submitted CV into an uploaded file, as `_copy_source_file` stores it."""
        CvVersion.objects.filter(pk=self.application.submitted_cv_version_id).update(
            source_file_key='applications/review.pdf'
        )
        self.application.refresh_from_db()
        self.application.allow_ai_analysis = consented
        self.application.save(update_fields=['allow_ai_analysis'])

    def extracted(self):
        item = {'title': 'Kỹ sư dữ liệu', 'subtitle': 'Data Co', 'start': None, 'end': None}
        MatchDocument.objects.create(
            kind=MatchDocument.Kind.CV,
            cv_version=self.application.submitted_cv_version,
            content_hash='c' * 64,
            extractor_version=EXTRACTOR_VERSION,
            model_version=model_version(),
            status=MatchDocument.Status.READY,
            profile_json={
                'source': 'upload',
                'title': 'Data Engineer',
                'skills': [{'name': 'Python', 'group': '', 'evidence': 'Câu bằng chứng'}],
                'experience': {
                    'months': 24,
                    'band': '2',
                    'basis': 'dates',
                    'items': [{'text': 'x'}],
                },
                'sections': [
                    {
                        'key': 'experience',
                        'items': [{**item, 'lines': ['Dựng pipeline Spark']}],
                    },
                    {'key': 'other', 'items': [{**item, 'lines': ['Ngày sinh 01/01/1995']}]},
                ],
                'quality': {'missing': []},
            },
        )

    def test_uploaded_cv_is_shared_as_the_file_with_its_extracted_profile(self):
        self.uploaded()
        self.extracted()
        _link, token = self.create_link()

        data = self.public().get(reverse('public-application-review', args=[token])).data

        self.assertIsNone(data['cv'])
        self.assertTrue(data['has_source_file'])
        self.assertEqual(data['profile']['title'], 'Data Engineer')
        file_url = reverse('public-application-review-cv-file', args=[token])
        with patch(
            'apps.applications.services.recruiter_cv.open_application_cv_file',
            return_value=BytesIO(b'%PDF-1.4'),
        ):
            response = self.public().get(file_url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'], 'application/pdf')
        self.assertEqual(
            self.public().get(reverse('public-application-review-cv-file', args=['x'])).status_code,
            404,
        )

    def test_uploaded_cv_without_ai_consent_is_still_shared_as_the_file(self):
        self.uploaded(consented=False)
        _link, token = self.create_link()

        data = self.public().get(reverse('public-application-review', args=[token])).data

        self.assertTrue(data['has_source_file'])
        self.assertIsNone(data['profile'])

    def test_scorecard_notifies_the_recruiter_once_and_can_be_edited(self):
        _link, token = self.create_link()
        url = reverse('public-application-review', args=[token])

        first = self.public().put(url, {'recommendation': 'yes', 'rating': 4}, format='json')
        second = self.public().put(
            url,
            {'recommendation': 'strong_yes', 'rating': 5, 'strengths': 'SQL tốt'},
            format='json',
        )

        self.assertEqual(first.status_code, 200, first.data)
        self.assertEqual(second.data['recommendation'], 'strong_yes')
        notices = EmployerNotification.objects.filter(
            recipient=self.employer,
            event_type=EmployerNotification.EventType.APPLICATION_REVIEW_SUBMITTED,
        )
        self.assertEqual(notices.count(), 1)
        self.assertIn(f'application={self.application.public_id}', notices.get().action_path)
        self.assertTrue(notices.get().action_path.endswith('&tab=reviews&stage=screening'))
        reviews = self.client.get(self.url('recruiter-application-reviews'))
        self.assertEqual(reviews.data['summary']['total'], 1)
        self.assertEqual(reviews.data['summary']['by_recommendation']['strong_yes'], 1)
        self.assertEqual(reviews.data['summary']['average_rating'], 5)

    def test_revoked_expired_and_unknown_links_look_the_same(self):
        link, token = self.create_link()
        _other, expired_token = self.create_link()
        ApplicationReviewLink.objects.exclude(public_id=link['public_id']).update(
            expires_at=timezone.now() - timedelta(minutes=1)
        )
        self.client.post(self.url('recruiter-application-review-link-revoke', link['public_id']))

        for raw in (token, expired_token, 'not-a-token'):
            with self.subTest(raw=raw[:6]):
                response = self.public().get(reverse('public-application-review', args=[raw]))
                self.assertEqual(response.status_code, 404)

    def test_links_are_private_to_the_job_poster(self):
        self.login(self.outsider)

        self.assertEqual(
            self.client.post(
                self.url('recruiter-application-review-links'),
                {'reviewer_name': 'X'},
                format='json',
            ).status_code,
            404,
        )
        self.assertEqual(
            self.client.get(self.url('recruiter-application-reviews')).status_code, 404
        )
