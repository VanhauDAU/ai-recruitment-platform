"""Danh sách lời mời kết nối NTD đã gửi từ Tìm CV ("Quản lý yêu cầu kết nối CV")."""

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.campaigns.models import RecruitmentCampaign
from apps.employers.models import Company
from apps.employers.tests.factories import make_employer_ready
from apps.jobs.models import Job

from ..models import CandidateSearchInvitation
from ..services import candidate_code

Status = CandidateSearchInvitation.Status
URL = reverse('recruiter-connection-invitations')


class RecruiterConnectionInvitationListTests(APITestCase):
    def setUp(self):
        users = get_user_model().objects
        self.employer = users.create_user(
            email='connect-employer@example.com', password='password', role='employer'
        )
        self.company = Company.objects.create(company_name='Connect Co', created_by=self.employer)
        make_employer_ready(self.employer, company=self.company, candidate_data=True)
        recruiter = self.employer.recruiter_profile
        self.campaign = RecruitmentCampaign.objects.create(
            owner=recruiter, company=self.company, name='Tuyển Backend'
        )
        self.campaign_job = self.job('Backend Engineer', campaign=self.campaign)
        self.loose_job = self.job('Kế toán')
        self.candidates = [
            users.create_user(email=f'connect-uv{index}@example.com', password='password')
            for index in range(3)
        ]
        now = timezone.now()
        self.pending = self.invite(self.candidates[0], self.campaign_job, now - timedelta(days=10))
        self.accepted = self.invite(
            self.candidates[1], self.campaign_job, now - timedelta(days=2), Status.ACCEPTED
        )
        self.declined = self.invite(self.candidates[2], self.loose_job, now, Status.DECLINED)
        self.client.force_authenticate(self.employer)

    def job(self, title, *, campaign=None, posted_by=None, company=None):
        return Job.objects.create(
            posted_by=posted_by or self.employer,
            company=company or self.company,
            campaign=campaign,
            title=title,
            description='d',
            status=Job.Status.ACTIVE,
        )

    def invite(self, candidate, job, invited_at, status=Status.PENDING):
        invitation = CandidateSearchInvitation.objects.create(
            recruiter=self.employer, candidate=candidate, job=job, status=status
        )
        # `invited_at` tự gán lúc tạo; đặt lại để thử lọc theo ngày.
        CandidateSearchInvitation.objects.filter(pk=invitation.pk).update(invited_at=invited_at)
        return invitation

    def ids(self, **params):
        response = self.client.get(URL, params)
        self.assertEqual(response.status_code, 200, response.data)
        return [row['public_id'] for row in response.data['results']]

    def test_lists_newest_first_with_anonymous_code_job_and_campaign(self):
        response = self.client.get(URL)
        self.assertEqual(response.data['count'], 3)
        first, second, third = response.data['results']
        self.assertEqual(
            [first['public_id'], second['public_id'], third['public_id']],
            [self.declined.public_id, self.accepted.public_id, self.pending.public_id],
        )
        self.assertEqual(second['code'], candidate_code(self.company.pk, self.candidates[1].pk))
        self.assertEqual(
            second['job'], {'public_id': self.campaign_job.public_id, 'title': 'Backend Engineer'}
        )
        self.assertEqual(
            second['campaign'], {'public_id': self.campaign.public_id, 'name': 'Tuyển Backend'}
        )
        self.assertIsNone(first['campaign'])
        self.assertNotIn('candidate', second)
        self.assertNotIn(self.candidates[1].email, str(response.data))

    def test_filters_by_campaign_status_and_sent_date(self):
        self.assertEqual(
            self.ids(campaign=self.campaign.public_id),
            [self.accepted.public_id, self.pending.public_id],
        )
        self.assertEqual(self.ids(status='accepted'), [self.accepted.public_id])
        today = timezone.localdate()
        self.assertEqual(
            self.ids(invited_from=(today - timedelta(days=3)).isoformat()),
            [self.declined.public_id, self.accepted.public_id],
        )
        self.assertEqual(
            self.ids(
                campaign=self.campaign.public_id,
                invited_to=(today - timedelta(days=5)).isoformat(),
            ),
            [self.pending.public_id],
        )

    def test_rejects_unknown_status_and_reversed_range(self):
        self.assertEqual(self.client.get(URL, {'status': 'archived'}).status_code, 400)
        self.assertEqual(self.client.get(URL, {'invited_from': 'hôm qua'}).status_code, 400)
        today = timezone.localdate()
        response = self.client.get(
            URL,
            {
                'invited_from': today.isoformat(),
                'invited_to': (today - timedelta(days=1)).isoformat(),
            },
        )
        self.assertEqual(response.status_code, 400)

    def test_follows_the_job_owner_not_other_recruiters(self):
        users = get_user_model().objects
        outsider = users.create_user(
            email='connect-outsider@example.com', password='password', role='employer'
        )
        other = Company.objects.create(company_name='Other Co', created_by=outsider)
        make_employer_ready(outsider, company=other, candidate_data=True)
        foreign = self.job('Foreign', posted_by=outsider, company=other)
        CandidateSearchInvitation.objects.create(
            recruiter=outsider, candidate=self.candidates[0], job=foreign
        )
        self.assertEqual(len(self.ids()), 3)

        # Bàn giao tin: lời mời đi theo người đang phụ trách tin.
        Job.objects.filter(pk=self.loose_job.pk).update(posted_by=outsider)
        self.assertNotIn(self.declined.public_id, self.ids())
        self.client.force_authenticate(outsider)
        self.assertEqual(len(self.ids()), 2)

    def test_paginates_with_a_fixed_number_of_queries(self):
        response = self.client.get(URL, {'page_size': 2})
        self.assertEqual((response.data['count'], len(response.data['results'])), (3, 2))
        before = self.count_queries()
        users = get_user_model().objects
        for index in range(3):
            candidate = users.create_user(email=f'connect-more{index}@example.com', password='x')
            self.invite(
                candidate, self.job(f'Thêm {index}', campaign=self.campaign), timezone.now()
            )
        self.assertEqual(self.count_queries(), before)

    def count_queries(self):
        with CaptureQueriesContext(connection) as context:
            self.assertEqual(self.client.get(URL).status_code, 200)
        return len(context.captured_queries)

    def test_requires_candidate_data_access(self):
        users = get_user_model().objects
        newcomer = users.create_user(
            email='connect-newcomer@example.com', password='password', role='employer'
        )
        make_employer_ready(newcomer)
        self.client.force_authenticate(newcomer)
        self.assertEqual(self.client.get(URL).status_code, 403)
