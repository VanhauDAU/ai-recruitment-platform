from datetime import timedelta

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.applications.models import Application
from apps.campaigns.models import RecruitmentCampaign
from apps.cvs.models import UserCv
from apps.cvs.services import create_initial_document
from apps.employers.models import Company, RecruiterProfile
from apps.employers.tests.factories import make_employer_ready
from apps.jobs.models import Job
from apps.jobs.tests.factories import open_visibility_window
from apps.messaging.models import Conversation, InterviewAppointment
from common.vietnam_time import vietnam_today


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
        self.active_job = Job.objects.create(
            posted_by=self.user,
            company=self.company,
            title='Nhân viên kinh doanh',
            description='Mô tả công việc',
            status=Job.Status.ACTIVE,
            view_count=120,
            application_count=4,
            **open_visibility_window(),
        )
        self.draft_job = Job.objects.create(
            posted_by=self.user,
            company=self.company,
            title='Trưởng nhóm bán hàng',
            description='Mô tả công việc',
            status=Job.Status.DRAFT,
            view_count=10,
        )
        self.client.force_authenticate(user=self.user)

    def _make_candidate_application(
        self, *, email, full_name, job, status_value=Application.Status.SUBMITTED
    ):
        candidate = User.objects.create_user(
            email=email,
            password='Password@123',
            role=User.Role.CANDIDATE,
            full_name=full_name,
        )
        cv = UserCv.objects.create(user=candidate, title=f'CV {full_name}')
        snapshot = create_initial_document(cv, candidate)
        return Application.objects.create(
            candidate=candidate,
            job=job,
            cv=cv,
            submitted_cv_version=snapshot,
            submitted_cv_title=cv.title,
            status=status_value,
            interviewed_at=timezone.now()
            if status_value == Application.Status.INTERVIEWED
            else None,
        )

    def test_employer_dashboard_returns_real_summary_and_new_sections(self):
        response = self.client.get(reverse('employer-dashboard'))

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(response.data['account']['company_name'], 'Công ty Acme')
        self.assertTrue(response.data['account']['verification']['account_ready'])
        self.assertEqual(response.data['summary']['jobs_total'], 2)
        # The recruiter is not verified yet, so the active job is hidden from candidates.
        self.assertEqual(response.data['summary']['jobs_active'], 0)
        self.assertEqual(response.data['summary']['jobs_hidden'], 1)
        self.assertEqual(response.data['summary']['jobs_draft'], 1)
        self.assertNotIn('jobs_pending', response.data['summary'])
        self.assertEqual(response.data['summary']['job_views'], 130)
        self.assertEqual(response.data['summary']['applications_total'], 0)
        self.assertNotIn('recruitment_need', response.data)
        self.assertNotIn('recent_jobs', response.data)
        self.assertNotIn('recent_applications', response.data)
        self.assertEqual(len(response.data['application_activity']), 7)
        self.assertEqual(response.data['active_campaigns'], [])
        self.assertEqual(response.data['active_campaigns_total'], 0)
        self.assertEqual(response.data['upcoming_interviews'], [])
        self.assertEqual(response.data['due_tasks'], [])

    def test_candidate_cannot_read_employer_dashboard(self):
        candidate = User.objects.create_user(
            email='candidate-dashboard@example.com',
            password='Password@123',
            role=User.Role.CANDIDATE,
        )
        self.client.force_authenticate(user=candidate)

        response = self.client.get(reverse('employer-dashboard'))

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_dashboard_active_campaigns_limits_five_campaigns_three_jobs_and_cv_statuses(self):
        make_employer_ready(self.user, company=self.company, candidate_data=True)
        campaigns = []
        for idx in range(6):
            campaigns.append(
                RecruitmentCampaign.objects.create(
                    company=self.company,
                    owner=self.recruiter,
                    name=f'Chiến dịch đang chạy {idx + 1}',
                    status=RecruitmentCampaign.Status.ACTIVE,
                    is_continuous=True,
                )
            )
        RecruitmentCampaign.objects.create(
            company=self.company,
            owner=self.recruiter,
            name='Chiến dịch tạm dừng',
            status=RecruitmentCampaign.Status.PAUSED,
        )
        RecruitmentCampaign.objects.create(
            company=self.company,
            owner=self.recruiter,
            name='Chiến dịch nháp',
            status=RecruitmentCampaign.Status.DRAFT,
        )

        featured_campaign = campaigns[-1]
        jobs = []
        for idx in range(4):
            jobs.append(
                Job.objects.create(
                    posted_by=self.user,
                    company=self.company,
                    campaign=featured_campaign,
                    title=f'Tin chiến dịch {idx + 1}',
                    description='Mô tả công việc',
                    status=Job.Status.ACTIVE,
                    number_of_vacancies=2,
                    view_count=20 + idx,
                    **open_visibility_window(),
                )
            )
        Job.objects.create(
            posted_by=self.user,
            company=self.company,
            campaign=featured_campaign,
            title='Tin nháp không hiển thị',
            description='Mô tả công việc',
            status=Job.Status.DRAFT,
            number_of_vacancies=1,
        )
        Job.objects.create(
            posted_by=self.user,
            company=self.company,
            campaign=featured_campaign,
            title='Tin đã đóng không hiển thị',
            description='Mô tả công việc',
            status=Job.Status.CLOSED,
            number_of_vacancies=1,
        )
        newest_job = jobs[-1]
        statuses = [
            Application.Status.SUBMITTED,
            Application.Status.VIEWED,
            Application.Status.SHORTLISTED,
            Application.Status.INTERVIEWED,
            Application.Status.ACCEPTED,
            Application.Status.REJECTED,
        ]
        for idx, status_value in enumerate(statuses):
            self._make_candidate_application(
                email=f'cv-status-{idx}@example.com',
                full_name=f'Ứng viên {idx}',
                job=newest_job,
                status_value=status_value,
            )

        response = self.client.get(reverse('employer-dashboard'))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['active_campaigns_total'], 6)
        self.assertEqual(len(response.data['active_campaigns']), 5)
        names = [item['name'] for item in response.data['active_campaigns']]
        self.assertNotIn('Chiến dịch tạm dừng', names)
        self.assertNotIn('Chiến dịch nháp', names)

        top_campaign = response.data['active_campaigns'][0]
        self.assertEqual(top_campaign['public_id'], featured_campaign.public_id)
        self.assertEqual(top_campaign['job_count'], 6)
        self.assertEqual(top_campaign['active_job_count'], 4)
        self.assertEqual(top_campaign['headcount'], 10)
        self.assertEqual(top_campaign['candidate_count'], 6)
        self.assertEqual(top_campaign['application_count'], 6)
        self.assertEqual(top_campaign['unviewed_count'], 1)
        self.assertEqual(top_campaign['accepted_count'], 1)
        self.assertEqual(len(top_campaign['jobs']), 3)
        self.assertEqual(
            [item['title'] for item in top_campaign['jobs']],
            ['Tin chiến dịch 4', 'Tin chiến dịch 3', 'Tin chiến dịch 2'],
        )
        self.assertNotIn(
            'Tin nháp không hiển thị', [item['title'] for item in top_campaign['jobs']]
        )
        self.assertNotIn(
            'Tin đã đóng không hiển thị', [item['title'] for item in top_campaign['jobs']]
        )
        first_job = top_campaign['jobs'][0]
        self.assertEqual(first_job['application_summary']['total'], 6)
        for status_value in statuses:
            self.assertEqual(first_job['application_summary']['by_status'][status_value], 1)

    def test_dashboard_upcoming_interviews_filters_expired_and_redacts_until_ready(self):
        now = timezone.now()
        job = self.active_job
        app_ongoing = self._make_candidate_application(
            email='itv-ongoing@example.com',
            full_name='Nguyễn Đang Họp',
            job=job,
            status_value=Application.Status.INTERVIEWED,
        )
        app_upcoming = self._make_candidate_application(
            email='itv-upcoming@example.com',
            full_name='Trần Sắp Tới',
            job=job,
            status_value=Application.Status.INTERVIEWED,
        )
        app_expired = self._make_candidate_application(
            email='itv-expired@example.com',
            full_name='Lê Đã Hết Hạn',
            job=job,
            status_value=Application.Status.INTERVIEWED,
        )
        app_overdue_proposal = self._make_candidate_application(
            email='itv-overdue@example.com',
            full_name='Phạm Quá Giờ Chờ',
            job=job,
            status_value=Application.Status.INTERVIEWED,
        )
        app_cancelled = self._make_candidate_application(
            email='itv-cancelled@example.com',
            full_name='Vũ Đã Hủy',
            job=job,
            status_value=Application.Status.INTERVIEWED,
        )

        def make_itv(application, *, starts_at, duration_minutes, itv_status, mode='online'):
            conv = Conversation.objects.create(
                job=job,
                company=self.company,
                candidate=application.candidate,
                origin=Conversation.Origin.APPLICATION,
            )
            return InterviewAppointment.objects.create(
                conversation=conv,
                application=application,
                proposed_by=self.user,
                starts_at=starts_at,
                duration_minutes=duration_minutes,
                mode=mode,
                meeting_url='https://meet.example.com/room' if mode == 'online' else '',
                status=itv_status,
            )

        itv_upcoming = make_itv(
            app_upcoming,
            starts_at=now + timedelta(hours=3),
            duration_minutes=45,
            itv_status=InterviewAppointment.Status.PROPOSED,
        )
        itv_ongoing = make_itv(
            app_ongoing,
            starts_at=now - timedelta(minutes=15),
            duration_minutes=60,
            itv_status=InterviewAppointment.Status.ACCEPTED,
        )
        make_itv(
            app_expired,
            starts_at=now - timedelta(hours=3),
            duration_minutes=60,
            itv_status=InterviewAppointment.Status.ACCEPTED,
        )
        make_itv(
            app_overdue_proposal,
            starts_at=now - timedelta(minutes=10),
            duration_minutes=60,
            itv_status=InterviewAppointment.Status.PROPOSED,
        )
        make_itv(
            app_cancelled,
            starts_at=now + timedelta(hours=5),
            duration_minutes=60,
            itv_status=InterviewAppointment.Status.CANCELLED,
        )

        blocked = self.client.get(reverse('employer-dashboard'))
        self.assertEqual(blocked.data['summary']['applications_total'], 5)
        self.assertEqual(
            blocked.data['funnel'],
            {'received': 5, 'shortlisted': 0, 'interviewed': 5, 'accepted': 0, 'rejected': 0},
        )
        self.assertEqual(blocked.data['upcoming_interviews'], [])

        make_employer_ready(
            self.user,
            company=self.company,
            candidate_data=True,
        )
        allowed = self.client.get(reverse('employer-dashboard'))
        interviews = allowed.data['upcoming_interviews']
        self.assertEqual(
            [item['public_id'] for item in interviews],
            [itv_ongoing.public_id, itv_upcoming.public_id],
        )
        self.assertEqual(interviews[0]['timing_state'], 'ongoing')
        self.assertEqual(interviews[0]['candidate_name'], 'Nguyễn Đang Họp')
        self.assertEqual(interviews[1]['timing_state'], 'upcoming')
        self.assertEqual(interviews[1]['candidate_name'], 'Trần Sắp Tới')

    def test_dashboard_due_tasks_includes_expiring_jobs_ending_campaigns_and_pending_decisions(
        self,
    ):
        make_employer_ready(self.user, company=self.company, candidate_data=True)
        today = vietnam_today()
        now = timezone.now()

        expiring_job = Job.objects.create(
            posted_by=self.user,
            company=self.company,
            title='Kỹ sư Backend sắp hết hạn',
            description='Mô tả công việc',
            status=Job.Status.ACTIVE,
            deadline=today + timedelta(days=2),
            visibility_starts_at=now - timedelta(days=5),
            visibility_ends_at=now + timedelta(days=10),
        )
        # Tin đã hết hạn không xuất hiện trong việc sắp đến hạn.
        Job.objects.create(
            posted_by=self.user,
            company=self.company,
            title='Tin đã hết hạn',
            description='Mô tả công việc',
            status=Job.Status.ACTIVE,
            deadline=today - timedelta(days=1),
            visibility_starts_at=now - timedelta(days=10),
            visibility_ends_at=now + timedelta(days=5),
        )
        ending_campaign = RecruitmentCampaign.objects.create(
            company=self.company,
            owner=self.recruiter,
            name='Chiến dịch quý IV',
            status=RecruitmentCampaign.Status.ACTIVE,
            start_date=today - timedelta(days=10),
            target_date=today + timedelta(days=3),
            is_continuous=False,
        )
        decision_app = self._make_candidate_application(
            email='decision-due@example.com',
            full_name='Ứng viên đã PV',
            job=expiring_job,
            status_value=Application.Status.INTERVIEWED,
        )
        Application.objects.filter(pk=decision_app.pk).update(
            interview_ended_at=now - timedelta(days=1),
        )
        response_app = self._make_candidate_application(
            email='response-due@example.com',
            full_name='Ứng viên chờ trả lời',
            job=expiring_job,
            status_value=Application.Status.SUBMITTED,
        )
        # Mặc định flash_badge_response_hours = 72h; nộp 60h trước => còn 12h (trong cửa sổ 24h).
        Application.objects.filter(pk=response_app.pk).update(
            applied_at=now - timedelta(hours=60),
        )

        response = self.client.get(reverse('employer-dashboard'))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        tasks = response.data['due_tasks']
        kinds_by_subject = {(item['kind'], item['subject_public_id']) for item in tasks}
        self.assertIn(('job_expiring', expiring_job.public_id), kinds_by_subject)
        self.assertIn(('campaign_ending', ending_campaign.public_id), kinds_by_subject)
        self.assertIn(('application_response_due', expiring_job.public_id), kinds_by_subject)
        self.assertIn(('interview_decision_due', expiring_job.public_id), kinds_by_subject)
        self.assertNotIn('Tin đã hết hạn', [item['subject_title'] for item in tasks])

    def test_dashboard_query_count_stays_flat_with_multiple_campaigns_and_jobs(self):
        make_employer_ready(self.user, company=self.company, candidate_data=True)
        for c_idx in range(3):
            campaign = RecruitmentCampaign.objects.create(
                company=self.company,
                owner=self.recruiter,
                name=f'Campaign QB {c_idx}',
                status=RecruitmentCampaign.Status.ACTIVE,
            )
            for j_idx in range(4):
                job = Job.objects.create(
                    posted_by=self.user,
                    company=self.company,
                    campaign=campaign,
                    title=f'Job QB {c_idx}-{j_idx}',
                    description='Mô tả',
                    status=Job.Status.ACTIVE,
                    **open_visibility_window(),
                )
                self._make_candidate_application(
                    email=f'qb-{c_idx}-{j_idx}@example.com',
                    full_name=f'Candidate {c_idx}-{j_idx}',
                    job=job,
                )

        with self.assertNumQueries(33):
            response = self.client.get(reverse('employer-dashboard'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['active_campaigns']), 3)

        # Thêm chiến dịch, tin và ứng viên không làm tăng số query (không N+1).
        extra_campaign = RecruitmentCampaign.objects.create(
            company=self.company,
            owner=self.recruiter,
            name='Campaign QB Extra',
            status=RecruitmentCampaign.Status.ACTIVE,
        )
        for j_idx in range(4):
            extra_job = Job.objects.create(
                posted_by=self.user,
                company=self.company,
                campaign=extra_campaign,
                title=f'Extra Job {j_idx}',
                description='Mô tả',
                status=Job.Status.ACTIVE,
                **open_visibility_window(),
            )
            self._make_candidate_application(
                email=f'qb-extra-{j_idx}@example.com',
                full_name=f'Candidate Extra {j_idx}',
                job=extra_job,
            )

        with self.assertNumQueries(33):
            extra_response = self.client.get(reverse('employer-dashboard'))
        self.assertEqual(extra_response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(extra_response.data['active_campaigns']), 4)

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
