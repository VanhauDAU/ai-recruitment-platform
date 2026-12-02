from datetime import timedelta

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.applications.models import Application
from apps.cvs.models import UserCv
from apps.cvs.services import create_initial_document
from apps.employers.models import Company, RecruiterProfile
from apps.employers.tests.factories import make_employer_ready
from apps.jobs.models import Job
from apps.jobs.tests.factories import open_visibility_window


class EmployerDashboardApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='dashboard-employer@example.com',
            password='Password@123',
            role=User.Role.EMPLOYER,
            full_name='Nguyễn An',
            email_verified=True,
        )
        self.company = Company.objects.create(
            company_name='Công ty Acme',
            tax_code='0101234567',
            created_by=self.user,
        )
        self.recruiter = RecruiterProfile.objects.create(
            user=self.user,
            company=self.company,
            company_role=RecruiterProfile.CompanyRole.OWNER,
            registration_completed_at=timezone.now(),
        )
        Job.objects.create(
            posted_by=self.user,
            company=self.company,
            title='Nhân viên kinh doanh',
            description='Mô tả công việc',
            status=Job.Status.ACTIVE,
            view_count=120,
            application_count=4,
            **open_visibility_window(),
        )
        Job.objects.create(
            posted_by=self.user,
            company=self.company,
            title='Trưởng nhóm bán hàng',
            description='Mô tả công việc',
            status=Job.Status.DRAFT,
            view_count=10,
        )
        self.client.force_authenticate(user=self.user)

    def test_employer_dashboard_returns_real_summary_and_recent_work(self):
        response = self.client.get(reverse('employer-dashboard'))

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertTrue(response.data['account']['verification']['account_ready'])
        self.assertEqual(response.data['summary']['jobs_total'], 2)
        # The recruiter is not verified yet, so the active job is hidden from candidates.
        self.assertEqual(response.data['summary']['jobs_active'], 0)
        self.assertEqual(response.data['summary']['jobs_hidden'], 1)
        self.assertEqual(
            [job['status'] for job in response.data['recent_jobs']], ['draft', 'hidden']
        )
        self.assertEqual(response.data['summary']['jobs_draft'], 1)
        self.assertNotIn('jobs_pending', response.data['summary'])
        self.assertEqual(response.data['summary']['applications_total'], 0)
        self.assertEqual(response.data['summary']['interviews_upcoming'], 0)
        self.assertNotIn('recruitment_need', response.data)
        self.assertEqual(len(response.data['recent_jobs']), 2)
        self.assertEqual(
            response.data['recent_jobs'][1]['pipeline'],
            {'received': 0, 'shortlisted': 0, 'interviewed': 0, 'accepted': 0, 'rejected': 0},
        )

    def _apply(self, job, email, **fields):
        candidate = User.objects.create_user(
            email=email, password='Password@123', role=User.Role.CANDIDATE
        )
        cv = UserCv.objects.create(user=candidate, title='CV')
        return Application.objects.create(
            candidate=candidate,
            job=job,
            cv=cv,
            submitted_cv_version=create_initial_document(cv, candidate),
            submitted_cv_title=cv.title,
            **fields,
        )

    def test_dashboard_counts_each_job_pipeline_and_the_last_two_weeks(self):
        job = Job.objects.get(posted_by=self.user, status=Job.Status.ACTIVE)
        now = timezone.now()
        self._apply(job, 'a@example.com', shortlisted_at=now, interviewed_at=now)
        self._apply(
            job,
            'b@example.com',
            shortlisted_at=now,
            status=Application.Status.REJECTED,
        )
        old = self._apply(job, 'c@example.com')
        Application.objects.filter(pk=old.pk).update(applied_at=now - timedelta(days=10))
        replaced = self._apply(job, 'd@example.com')
        Application.objects.filter(pk=replaced.pk).update(is_current=False)

        response = self.client.get(reverse('employer-dashboard'))

        summary = response.data['summary']
        self.assertEqual(summary['applications_total'], 3)
        self.assertEqual(summary['applications_this_week'], 2)
        self.assertEqual(summary['applications_last_week'], 1)
        pipeline = next(
            item['pipeline']
            for item in response.data['recent_jobs']
            if item['public_id'] == job.public_id
        )
        self.assertEqual(
            pipeline,
            {'received': 3, 'shortlisted': 2, 'interviewed': 1, 'accepted': 0, 'rejected': 1},
        )
        self.assertEqual(pipeline, dict(response.data['funnel']))

    def test_candidate_cannot_read_employer_dashboard(self):
        candidate = User.objects.create_user(
            email='candidate-dashboard@example.com',
            password='Password@123',
            role=User.Role.CANDIDATE,
        )
        self.client.force_authenticate(user=candidate)

        response = self.client.get(reverse('employer-dashboard'))

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_dashboard_keeps_counts_but_redacts_candidate_cards_until_access_is_ready(self):
        candidate = User.objects.create_user(
            email='dashboard-candidate@example.com',
            password='Password@123',
            role=User.Role.CANDIDATE,
            full_name='Ứng viên dashboard',
        )
        cv = UserCv.objects.create(user=candidate, title='Dashboard CV')
        snapshot = create_initial_document(cv, candidate)
        job = Job.objects.filter(posted_by=self.user).first()
        Application.objects.create(
            candidate=candidate,
            job=job,
            cv=cv,
            submitted_cv_version=snapshot,
            submitted_cv_title=cv.title,
        )

        blocked = self.client.get(reverse('employer-dashboard'))
        self.assertEqual(blocked.data['summary']['applications_total'], 1)
        self.assertEqual(
            blocked.data['funnel'],
            {'received': 1, 'shortlisted': 0, 'interviewed': 0, 'accepted': 0, 'rejected': 0},
        )
        self.assertEqual(blocked.data['recent_applications'], [])

        make_employer_ready(
            self.user,
            company=self.company,
            candidate_data=True,
        )
        allowed = self.client.get(reverse('employer-dashboard'))
        self.assertEqual(allowed.data['summary']['applications_total'], 1)
        self.assertEqual(
            allowed.data['recent_applications'][0]['candidate_name'],
            'Ứng viên dashboard',
        )

    def test_dashboard_repairs_legacy_employer_without_recruiter_profile(self):
        legacy_employer = User.objects.create_user(
            email='legacy-dashboard-employer@example.com',
            password='Password@123',
            role=User.Role.EMPLOYER,
        )
        self.client.force_authenticate(user=legacy_employer)

        response = self.client.get(reverse('employer-dashboard'))

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertTrue(RecruiterProfile.objects.filter(user=legacy_employer).exists())
