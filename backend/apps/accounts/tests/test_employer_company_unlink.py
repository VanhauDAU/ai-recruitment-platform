from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.employers.models import (
    Company,
    CompanyDocument,
    CompanyUpdateRequest,
    EmployerCompanyLinkEvent,
    EmployerComplianceHold,
    EmployerVerificationCase,
    EmployerVerificationEvent,
    RecruiterProfile,
)

from ..models import AdminAccessAuditLog, User


class EmployerCompanyUnlinkApiTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            email='company-unlink-admin@example.com',
            password='Password@123',
        )
        self.employer = User.objects.create_user(
            email='company-unlink-employer@example.com',
            password='Password@123',
            role=User.Role.EMPLOYER,
        )
        self.company_owner = User.objects.create_user(
            email='company-unlink-owner@example.com',
            password='Password@123',
            role=User.Role.EMPLOYER,
        )
        self.company = Company.objects.create(
            company_name='Công ty bị chọn nhầm',
            tax_code='0311111111',
            created_by=self.company_owner,
        )
        self.recruiter = RecruiterProfile.objects.create(
            user=self.employer,
            company=self.company,
            company_role=RecruiterProfile.CompanyRole.MEMBER,
        )
        self.case = EmployerVerificationCase.objects.create(
            recruiter=self.recruiter,
            company=self.company,
        )
        self.client.force_authenticate(self.admin)

    def endpoint(self, action):
        return reverse(
            f'admin-account-{action}',
            kwargs={'public_id': self.employer.public_id},
        )

    def preview(self, reason='Nhà tuyển dụng xác nhận đã chọn nhầm công ty.'):
        return self.client.post(
            self.endpoint('company-unlink-impact'),
            {'reason': reason},
            format='json',
        )

    def test_clean_member_link_requires_preview_then_is_unlinked_with_audit(self):
        preview = self.preview()

        self.assertEqual(preview.status_code, status.HTTP_200_OK, preview.data)
        self.assertTrue(preview.data['can_apply'])
        self.assertEqual(preview.data['blockers'], [])
        response = self.client.post(
            self.endpoint('unlink-company'),
            {
                'reason': 'Nhà tuyển dụng xác nhận đã chọn nhầm công ty.',
                'impact_token': preview.data['impact_token'],
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.recruiter.refresh_from_db()
        self.case.refresh_from_db()
        self.assertIsNone(self.recruiter.company_id)
        self.assertEqual(self.recruiter.company_role, '')
        self.assertIsNone(self.case.company_id)
        event = EmployerCompanyLinkEvent.objects.get(recruiter=self.recruiter)
        self.assertEqual(event.company_id, self.company.pk)
        self.assertNotIn('email', event.impact_snapshot)
        self.assertTrue(
            AdminAccessAuditLog.objects.filter(
                action='unlink_employer_company',
                target_public_id=self.employer.public_id,
            ).exists()
        )

    def confirm(self, preview):
        return self.client.post(
            self.endpoint('unlink-company'),
            {
                'reason': 'Nhà tuyển dụng xác nhận đã chọn nhầm công ty.',
                'impact_token': preview.data['impact_token'],
            },
            format='json',
        )

    def test_unapproved_submissions_are_withdrawn_with_the_link(self):
        self.case.status = EmployerVerificationCase.Status.PENDING
        self.case.verification_method = (
            EmployerVerificationCase.VerificationMethod.BUSINESS_REGISTRATION
        )
        self.case.save()
        document = CompanyDocument.objects.create(
            company=self.company,
            uploaded_by=self.employer,
            recruiter=self.recruiter,
            verification_case=self.case,
            doc_type=CompanyDocument.DocType.BUSINESS_REGISTRATION,
            file_url='private/company-link-proof.pdf',
        )
        update = CompanyUpdateRequest.objects.create(
            company=self.company,
            requested_by=self.employer,
            changes={'company_name': 'Tên mới'},
        )

        preview = self.preview()
        response = self.confirm(preview)

        self.assertTrue(preview.data['can_apply'], preview.data)
        self.assertEqual(preview.data['blockers'], [])
        self.assertEqual(
            preview.data['withdrawals'],
            ['VERIFICATION_CASE', 'VERIFICATION_DOCUMENTS', 'COMPANY_UPDATE_REQUESTS'],
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.case.refresh_from_db()
        document.refresh_from_db()
        update.refresh_from_db()
        self.assertEqual(self.case.status, EmployerVerificationCase.Status.DRAFT)
        self.assertIsNone(self.case.company_id)
        self.assertTrue(
            self.case.events.filter(
                event_type=EmployerVerificationEvent.EventType.WITHDRAWN_BY_UNLINK
            ).exists()
        )
        self.assertFalse(document.is_current)
        self.assertEqual(update.status, CompanyUpdateRequest.Status.CANCELLED)

    def test_approved_verification_is_withdrawn_with_the_link(self):
        self.case.status = EmployerVerificationCase.Status.APPROVED
        self.case.save(update_fields=['status', 'updated_at'])

        preview = self.preview()
        response = self.confirm(preview)

        self.assertEqual(preview.data['blockers'], [])
        self.assertEqual(preview.data['withdrawals'], ['VERIFICATION_CASE'])
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.recruiter.refresh_from_db()
        self.case.refresh_from_db()
        self.assertIsNone(self.recruiter.company_id)
        self.assertEqual(self.case.status, EmployerVerificationCase.Status.DRAFT)

    def test_compliance_hold_does_not_block_and_stays_on_the_recruiter(self):
        self.case.status = EmployerVerificationCase.Status.REVOKED
        self.case.save(update_fields=['status', 'updated_at'])
        hold = EmployerComplianceHold.objects.create(
            recruiter=self.recruiter,
            verification_case=self.case,
            source=EmployerComplianceHold.Source.VERIFICATION,
            reason=EmployerComplianceHold.Reason.VERIFICATION_REVOKED,
        )

        preview = self.preview()
        response = self.confirm(preview)

        self.assertEqual(preview.data['blockers'], [])
        self.assertEqual(preview.data['counts']['active_compliance_holds'], 1)
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        hold.refresh_from_db()
        self.assertEqual(hold.status, EmployerComplianceHold.Status.ACTIVE)

    def test_owner_can_leave_only_once_no_other_member_remains(self):
        self.recruiter.company_role = RecruiterProfile.CompanyRole.OWNER
        self.recruiter.save(update_fields=['company_role', 'updated_at'])
        sole_owner = self.preview()
        colleague = User.objects.create_user(
            email='company-unlink-colleague@example.com',
            password='Password@123',
            role=User.Role.EMPLOYER,
        )
        RecruiterProfile.objects.create(
            user=colleague, company=self.company, company_role=RecruiterProfile.CompanyRole.MEMBER
        )
        owner_with_members = self.preview()

        self.assertTrue(sole_owner.data['can_apply'], sole_owner.data)
        self.assertEqual(owner_with_members.data['blockers'], ['COMPANY_OWNER_WITH_MEMBERS'])
        self.assertEqual(owner_with_members.data['impact_token'], '')

    def test_jobs_and_campaigns_do_not_block_and_auto_resolve_on_unlink(self):
        from apps.campaigns.models import RecruitmentCampaign
        from apps.employers.tests.factories import make_verified_representative
        from apps.jobs.models import Job

        owner_profile = make_verified_representative(self.company_owner, company=self.company)
        active_job = Job.objects.create(
            posted_by=self.employer,
            company=self.company,
            title='Backend Engineer',
            description='Mô tả',
            status=Job.Status.ACTIVE,
        )
        closed_job = Job.objects.create(
            posted_by=self.employer,
            company=self.company,
            title='QA Engineer',
            description='Mô tả',
            status=Job.Status.CLOSED,
        )
        campaign = RecruitmentCampaign.objects.create(
            owner=self.recruiter,
            company=self.company,
            name='Chiến dịch Q4',
            status=RecruitmentCampaign.Status.ACTIVE,
        )

        preview = self.preview()
        self.assertEqual(preview.data['blockers'], [])
        self.assertEqual(preview.data['resource_resolution'], 'handover_to_owner')
        response = self.confirm(preview)
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)

        active_job.refresh_from_db()
        closed_job.refresh_from_db()
        campaign.refresh_from_db()
        self.assertEqual(active_job.posted_by, self.company_owner)
        self.assertEqual(active_job.status, Job.Status.ACTIVE)
        self.assertEqual(closed_job.posted_by, self.company_owner)
        self.assertEqual(campaign.owner, owner_profile)

        # Solo owner without other members auto-closes open resources on unlink.
        owner_preview = self.client.post(
            reverse(
                'admin-account-company-unlink-impact',
                kwargs={'public_id': self.company_owner.public_id},
            ),
            {'reason': 'Đóng công ty cũ.'},
            format='json',
        )
        self.assertEqual(owner_preview.data['blockers'], [])
        self.assertEqual(owner_preview.data['resource_resolution'], 'close_open')
        owner_confirm = self.client.post(
            reverse(
                'admin-account-unlink-company',
                kwargs={'public_id': self.company_owner.public_id},
            ),
            {
                'reason': 'Đóng công ty cũ.',
                'impact_token': owner_preview.data['impact_token'],
            },
            format='json',
        )
        self.assertEqual(owner_confirm.status_code, status.HTTP_200_OK, owner_confirm.data)
        active_job.refresh_from_db()
        campaign.refresh_from_db()
        self.assertEqual(active_job.status, Job.Status.CLOSED)
        self.assertIn(campaign.status, RecruitmentCampaign.TERMINAL_STATUSES)

    def test_new_business_data_after_preview_makes_confirmation_stale(self):
        preview = self.preview()
        CompanyUpdateRequest.objects.create(
            company=self.company,
            requested_by=self.employer,
            changes={'company_name': 'Tên mới'},
        )

        response = self.client.post(
            self.endpoint('unlink-company'),
            {
                'reason': 'Nhà tuyển dụng xác nhận đã chọn nhầm công ty.',
                'impact_token': preview.data['impact_token'],
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT, response.data)
        self.recruiter.refresh_from_db()
        self.assertEqual(self.recruiter.company_id, self.company.pk)

    def test_reason_is_required_on_confirm_and_other_actor_cannot_reuse_target_state(self):
        blank_preview = self.client.post(
            self.endpoint('company-unlink-impact'),
            {'reason': ''},
            format='json',
        )
        self.assertEqual(blank_preview.status_code, status.HTTP_200_OK, blank_preview.data)
        missing = self.client.post(
            self.endpoint('unlink-company'),
            {'reason': '', 'impact_token': blank_preview.data['impact_token']},
            format='json',
        )
        self.assertEqual(missing.status_code, status.HTTP_400_BAD_REQUEST)
        reused = self.client.post(
            self.endpoint('unlink-company'),
            {
                'reason': 'Nhà tuyển dụng xác nhận đã chọn nhầm công ty.',
                'impact_token': blank_preview.data['impact_token'],
            },
            format='json',
        )
        self.assertEqual(reused.status_code, status.HTTP_409_CONFLICT, reused.data)
        self.recruiter.refresh_from_db()
        self.assertEqual(self.recruiter.company_id, self.company.pk)

        other = User.objects.create_user(
            email='company-unlink-other@example.com',
            password='Password@123',
            role=User.Role.EMPLOYER,
        )
        RecruiterProfile.objects.create(
            user=other,
            company=self.company,
            company_role=RecruiterProfile.CompanyRole.MEMBER,
        )
        preview = self.preview()
        response = self.client.post(
            reverse('admin-account-unlink-company', kwargs={'public_id': other.public_id}),
            {
                'reason': 'Nhà tuyển dụng xác nhận đã chọn nhầm công ty.',
                'impact_token': preview.data['impact_token'],
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
