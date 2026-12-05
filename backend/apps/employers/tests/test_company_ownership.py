"""Who approves a join, and how a company changes hands.

"Duyệt tham gia" (owner) and "xác thực tài khoản" (admin) stay separate: only
a verified, active owner approves; without one the administrators do.
"""

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.tests.factories import make_admin

from ..models import (
    Company,
    CompanyJoinRequest,
    CompanyLeaveRequest,
    EmployerCompanyLinkEvent,
    EmployerNotification,
    RecruiterProfile,
)
from ..services import company_owners, process_due_company_leave_requests, request_company_join
from .factories import make_verified_representative

User = get_user_model()


def _employer(email):
    return User.objects.create_user(email=email, password='Password@123', role=User.Role.EMPLOYER)


class CompanyOwnershipTests(APITestCase):
    def setUp(self):
        self.owner = _employer('owner@example.com')
        self.company = Company.objects.create(company_name='Acme', created_by=self.owner)
        make_verified_representative(self.owner, company=self.company)
        self.member = _employer('member@example.com')
        self.member_profile = make_verified_representative(self.member, company=self.company)
        self.requester = _employer('requester@example.com')
        self.admin = make_admin('ops@example.com')

    def _request(self):
        return request_company_join(self.requester, self.company.public_id)

    def _deactivate_owner(self):
        self.owner.is_active = False
        self.owner.save(update_fields=['is_active'])

    def test_an_unverified_owner_cannot_approve_and_admins_take_over(self):
        RecruiterProfile.objects.filter(user=self.owner).update(company_role='member')
        unverified = _employer('unverified@example.com')
        RecruiterProfile.objects.create(
            user=unverified, company=self.company, company_role=RecruiterProfile.CompanyRole.OWNER
        )
        join_request = self._request()
        self.assertFalse(
            EmployerNotification.objects.filter(
                recipient=unverified,
                event_type=EmployerNotification.EventType.COMPANY_JOIN_REQUESTED,
            ).exists()
        )

        self.client.force_authenticate(unverified)
        by_owner = self.client.post(
            reverse(
                'employer-company-join-decision',
                kwargs={'public_id': join_request.public_id, 'decision': 'approve'},
            )
        )
        self.client.force_authenticate(self.admin)
        queue = self.client.get(reverse('admin-company-join-request-list'), {'awaiting_admin': '1'})
        by_admin = self.client.post(
            reverse(
                'admin-company-join-request-decide',
                kwargs={'public_id': join_request.public_id, 'decision': 'approve'},
            )
        )

        self.assertEqual(by_owner.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn('xác thực', str(by_owner.data))
        self.assertEqual(
            [row['public_id'] for row in queue.data['results']], [join_request.public_id]
        )
        self.assertTrue(queue.data['results'][0]['can_decide'])
        self.assertEqual(by_admin.status_code, status.HTTP_200_OK, by_admin.data)
        profile = RecruiterProfile.objects.get(user=self.requester)
        self.assertEqual(profile.company, self.company)
        self.assertEqual(profile.company_role, RecruiterProfile.CompanyRole.MEMBER)

    def test_admins_only_watch_while_an_eligible_owner_exists(self):
        join_request = self._request()
        self.client.force_authenticate(self.admin)

        listed = self.client.get(reverse('admin-company-join-request-list'))
        decided = self.client.post(
            reverse(
                'admin-company-join-request-decide',
                kwargs={'public_id': join_request.public_id, 'decision': 'approve'},
            )
        )

        self.assertFalse(listed.data['results'][0]['can_decide'])
        self.assertEqual(decided.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            CompanyJoinRequest.objects.get(pk=join_request.pk).status,
            CompanyJoinRequest.Status.PENDING,
        )

    def test_requester_sees_that_an_administrator_will_decide(self):
        self._deactivate_owner()
        self._request()
        self.client.force_authenticate(self.requester)

        mine = self.client.get(reverse('employer-company-join-mine'))

        self.assertTrue(mine.data['awaiting_admin'])

    def test_owner_transfers_to_a_verified_member(self):
        self.client.force_authenticate(self.owner)

        response = self.client.post(
            reverse('employer-company-ownership-transfer'),
            {'recruiter': self.member_profile.public_id},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT, response.data)
        self.assertEqual(
            list(company_owners(self.company).values_list('user', flat=True)), [self.member.pk]
        )
        self.assertEqual(
            RecruiterProfile.objects.get(user=self.owner).company_role,
            RecruiterProfile.CompanyRole.MEMBER,
        )
        self.assertTrue(
            EmployerCompanyLinkEvent.objects.filter(
                recruiter=self.member_profile,
                event_type=EmployerCompanyLinkEvent.EventType.OWNERSHIP_TRANSFERRED,
            ).exists()
        )

    def test_transfer_refuses_an_unverified_member(self):
        stranger = _employer('fresh@example.com')
        fresh = RecruiterProfile.objects.create(user=stranger, company=self.company)
        self.client.force_authenticate(self.owner)

        response = self.client.post(
            reverse('employer-company-ownership-transfer'),
            {'recruiter': fresh.public_id},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_admin_assigns_an_owner_only_when_the_company_has_none(self):
        url = reverse('admin-company-assign-owner', kwargs={'public_id': self.company.public_id})
        payload = {'recruiter': self.member_profile.public_id, 'reason': 'Owner nghỉ việc.'}
        self.client.force_authenticate(self.admin)

        while_owned = self.client.post(url, payload, format='json')
        self._deactivate_owner()
        assigned = self.client.post(url, payload, format='json')

        self.assertEqual(while_owned.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(assigned.status_code, status.HTTP_200_OK, assigned.data)
        self.assertEqual(
            RecruiterProfile.objects.get(user=self.owner).company_role,
            RecruiterProfile.CompanyRole.MEMBER,
        )
        self.member_profile.refresh_from_db()
        self.assertEqual(self.member_profile.company_role, RecruiterProfile.CompanyRole.OWNER)

    def test_an_owner_under_compliance_hold_hands_decisions_to_admins(self):
        from ..models import EmployerComplianceHold

        EmployerComplianceHold.objects.create(
            recruiter=RecruiterProfile.objects.get(user=self.owner),
            source=EmployerComplianceHold.Source.DPA,
            reason=EmployerComplianceHold.Reason.DPA_HOLD,
        )
        join_request = self._request()
        self.client.force_authenticate(self.admin)

        queue = self.client.get(reverse('admin-company-join-request-list'), {'awaiting_admin': '1'})

        self.assertEqual(
            [row['public_id'] for row in queue.data['results']], [join_request.public_id]
        )
        self.assertEqual(list(company_owners(self.company)), [])


class CompanyMemberManagementTests(APITestCase):
    def setUp(self):
        self.manager = _employer('manager@example.com')
        self.company = Company.objects.create(company_name='Acme', created_by=self.manager)
        make_verified_representative(self.manager, company=self.company)
        self.member = _employer('member@example.com')
        self.member_profile = make_verified_representative(self.member, company=self.company)

    def _members(self, user=None):
        self.client.force_authenticate(user or self.manager)
        return self.client.get(reverse('employer-company-members'))

    def _remove(self, member_id, reason='Đã nghỉ việc'):
        self.client.force_authenticate(self.manager)
        return self.client.post(
            reverse('employer-company-member-remove', args=[member_id]),
            {'reason': reason},
            format='json',
        )

    def test_manager_sees_members_with_role_verification_and_activity(self):
        from apps.jobs.models import Job

        Job.objects.create(
            posted_by=self.member,
            company=self.company,
            title='Tin',
            description='d',
            status=Job.Status.ACTIVE,
        )

        response = self._members()

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        manager, member = response.data
        self.assertEqual(manager['role_label'], 'Quản lý công ty')
        self.assertTrue(manager['is_me'])
        self.assertEqual(member['role'], 'member')
        self.assertEqual(member['verification_label'], 'Đã xác thực')
        self.assertEqual(member['active_job_count'], 1)
        self.assertTrue(member['can_transfer'])
        self.assertEqual(member['removal_blockers'], [])
        self.assertNotIn('member@example.com', str(response.data))

    def test_members_cannot_open_the_member_list(self):
        self.assertEqual(self._members(self.member).status_code, status.HTTP_403_FORBIDDEN)

    def test_manager_removes_a_member_and_their_link_is_withdrawn(self):
        response = self._remove(self.member_profile.public_id)

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT, response.data)
        self.member_profile.refresh_from_db()
        self.assertIsNone(self.member_profile.company)
        self.assertTrue(
            EmployerCompanyLinkEvent.objects.filter(
                event_type=EmployerCompanyLinkEvent.EventType.MEMBER_REMOVED
            ).exists()
        )
        self.assertTrue(
            EmployerNotification.objects.filter(
                recipient=self.member,
                event_type=EmployerNotification.EventType.COMPANY_LINK_REMOVED,
            ).exists()
        )

    def test_a_removed_member_keeps_a_verified_phone(self):
        self._remove(self.member_profile.public_id)

        self.client.force_authenticate(self.member)
        me = self.client.get(reverse('employer-me'))

        self.assertTrue(me.data['onboarding']['phone_verified'])

    def test_approved_proof_does_not_follow_a_member_back_into_a_company(self):
        from ..models import CompanyDocument

        self._remove(self.member_profile.public_id)
        RecruiterProfile.objects.filter(pk=self.member_profile.pk).update(
            company=self.company, company_role=RecruiterProfile.CompanyRole.MEMBER
        )
        self.client.force_authenticate(self.member)

        documents = self.client.get(reverse('employer-company-documents'), {'scope': 'mine'})
        me = self.client.get(reverse('employer-me'))

        self.assertFalse(
            CompanyDocument.objects.filter(recruiter=self.member_profile, is_current=True).exists()
        )
        self.assertFalse([row for row in documents.data if row.get('is_current') is not False])
        self.assertFalse(me.data['onboarding']['candidate_dpa_submitted'])
        self.assertFalse(me.data['onboarding']['business_doc_submitted'])

    def test_removal_never_targets_the_manager_and_supports_handover_or_close(self):
        from apps.jobs.models import Job

        closed_job = Job.objects.create(
            posted_by=self.member,
            company=self.company,
            title='Tin đã đóng',
            description='d',
            status=Job.Status.CLOSED,
        )
        active_job = Job.objects.create(
            posted_by=self.member,
            company=self.company,
            title='Tin đang mở',
            description='d',
            status=Job.Status.ACTIVE,
        )
        manager_profile = RecruiterProfile.objects.get(user=self.manager)

        self_removal = self._remove(manager_profile.public_id)
        self.assertEqual(self_removal.status_code, status.HTTP_400_BAD_REQUEST)

        # Default resource_action='handover' automatically hands over to the company owner.
        removed = self._remove(self.member_profile.public_id)
        self.assertLess(removed.status_code, 300, removed.data)
        closed_job.refresh_from_db()
        active_job.refresh_from_db()
        self.member_profile.refresh_from_db()
        self.assertEqual(closed_job.posted_by, self.manager)
        self.assertEqual(active_job.posted_by, self.manager)
        self.assertEqual(active_job.status, Job.Status.ACTIVE)
        self.assertIsNone(self.member_profile.company)

        # resource_action='close_open' closes active jobs and keeps history at the company.
        second = _employer('member2@example.com')
        second_profile = make_verified_representative(second, company=self.company)
        second_job = Job.objects.create(
            posted_by=second,
            company=self.company,
            title='Tin đóng khi gỡ',
            description='d',
            status=Job.Status.ACTIVE,
        )
        self.client.force_authenticate(self.manager)
        closed_remove = self.client.post(
            reverse('employer-company-member-remove', args=[second_profile.public_id]),
            {'reason': 'Nghỉ việc', 'resource_action': 'close_open'},
            format='json',
        )
        self.assertLess(closed_remove.status_code, 300, closed_remove.data)
        second_job.refresh_from_db()
        self.assertEqual(second_job.status, Job.Status.CLOSED)
        self.assertEqual(second_job.posted_by, second)


class CompanyHandoverTests(APITestCase):
    def setUp(self):
        from apps.jobs.models import Job

        self.manager = _employer('ho-manager@example.com')
        self.company = Company.objects.create(company_name='Acme', created_by=self.manager)
        self.manager_profile = make_verified_representative(self.manager, company=self.company)
        self.leaver = _employer('ho-leaver@example.com')
        self.leaver_profile = make_verified_representative(self.leaver, company=self.company)
        self.job = Job.objects.create(
            posted_by=self.leaver,
            company=self.company,
            title='Tin',
            description='d',
            status=Job.Status.ACTIVE,
        )
        self.client.force_authenticate(self.manager)

    def _hand_over(self, target=None):
        return self.client.post(
            reverse('employer-company-handover'),
            {
                'source': self.leaver_profile.public_id,
                'target': target or self.manager_profile.public_id,
            },
            format='json',
        )

    def test_handover_unblocks_removing_a_member_with_running_jobs(self):
        handed = self._hand_over()
        removed = self.client.post(
            reverse('employer-company-member-remove', args=[self.leaver_profile.public_id]),
            {'reason': 'Nghỉ việc'},
            format='json',
        )

        self.assertEqual(handed.status_code, status.HTTP_200_OK, handed.data)
        self.assertEqual(handed.data['job_count'], 1)
        self.job.refresh_from_db()
        self.assertEqual(self.job.posted_by, self.manager)
        self.assertEqual(removed.status_code, status.HTTP_204_NO_CONTENT, removed.data)
        self.assertTrue(
            EmployerNotification.objects.filter(
                recipient=self.manager, event_type=EmployerNotification.EventType.JOBS_HANDED_OVER
            ).exists()
        )

    def test_former_members_with_jobs_are_listed_until_handed_over(self):
        RecruiterProfile.objects.filter(pk=self.leaver_profile.pk).update(company=None)

        listed = self.client.get(reverse('employer-company-former-members'))
        self._hand_over()
        after = self.client.get(reverse('employer-company-former-members'))

        self.assertEqual([row['member_id'] for row in listed.data], [self.leaver_profile.public_id])
        self.assertEqual(listed.data[0]['active_job_count'], 1)
        self.assertEqual(after.data, [])

    def test_a_locked_member_waits_for_a_handover_and_the_lock_hold_ends_with_it(self):
        from django.utils import timezone

        from apps.jobs.models import Job

        User = self.leaver.__class__
        User.objects.filter(pk=self.leaver.pk).update(status=User.Status.INACTIVE)
        Job.objects.filter(pk=self.job.pk).update(
            policy_hold=Job.PolicyHold.TEMPORARY_LOCK, policy_held_at=timezone.now()
        )

        listed = self.client.get(reverse('employer-company-former-members'))
        self.assertEqual([row['member_id'] for row in listed.data], [self.leaver_profile.public_id])
        self.assertTrue(listed.data[0]['still_member'])

        self.assertEqual(self._hand_over().status_code, status.HTTP_200_OK)
        self.job.refresh_from_db()
        self.assertEqual(
            (self.job.posted_by, self.job.policy_hold), (self.manager, Job.PolicyHold.NONE)
        )
        self.assertEqual(self.client.get(reverse('employer-company-former-members')).data, [])

    def test_jobs_only_go_to_a_verified_member(self):
        stranger = _employer('ho-fresh@example.com')
        fresh = RecruiterProfile.objects.create(user=stranger, company=self.company)

        response = self._hand_over(target=fresh.public_id)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.job.refresh_from_db()
        self.assertEqual(self.job.posted_by, self.leaver)


class CompanyLeaveAndIsolationTests(APITestCase):
    def setUp(self):
        self.owner = _employer('leave-owner@example.com')
        self.company_a = Company.objects.create(company_name='Company A', created_by=self.owner)
        self.owner_profile = make_verified_representative(self.owner, company=self.company_a)
        self.leaver = _employer('leave-recruiter@example.com')
        self.leaver_profile = make_verified_representative(self.leaver, company=self.company_a)

    def test_solo_owner_leaves_immediately_and_closes_active_jobs(self):
        from apps.jobs.models import Job

        solo = _employer('solo@example.com')
        solo_company = Company.objects.create(company_name='Solo Co', created_by=solo)
        make_verified_representative(solo, company=solo_company)
        job = Job.objects.create(
            posted_by=solo,
            company=solo_company,
            title='Solo Active Job',
            description='d',
            status=Job.Status.ACTIVE,
        )

        self.client.force_authenticate(solo)
        response = self.client.post(
            reverse('employer-company-leave-mine'),
            {'reason': 'Đổi công ty mới'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertTrue(response.data['completed'])
        self.assertIsNone(RecruiterProfile.objects.get(user=solo).company)
        job.refresh_from_db()
        self.assertEqual(job.status, Job.Status.CLOSED)

    def test_member_leave_request_owner_approval_with_handover(self):
        from apps.jobs.models import Job

        job = Job.objects.create(
            posted_by=self.leaver,
            company=self.company_a,
            title='Tin cần bàn giao',
            description='d',
            status=Job.Status.ACTIVE,
        )
        self.client.force_authenticate(self.leaver)
        created = self.client.post(
            reverse('employer-company-leave-mine'),
            {'reason': 'Em chuyển công tác sang đơn vị mới.'},
            format='json',
        )
        self.assertEqual(created.status_code, status.HTTP_200_OK, created.data)
        self.assertFalse(created.data['completed'])
        self.assertEqual(created.data['leave_request']['job_count'], 1)
        leave_id = created.data['leave_request']['public_id']
        self.assertTrue(
            EmployerNotification.objects.filter(
                recipient=self.owner,
                event_type=EmployerNotification.EventType.COMPANY_LEAVE_REQUESTED,
            ).exists()
        )

        # Cancel and re-submit works cleanly.
        cancelled = self.client.delete(reverse('employer-company-leave-mine'))
        self.assertEqual(cancelled.status_code, status.HTTP_204_NO_CONTENT)
        resubmitted = self.client.post(
            reverse('employer-company-leave-mine'),
            {'reason': 'Gửi lại yêu cầu rời công ty.'},
            format='json',
        )
        self.assertEqual(resubmitted.status_code, status.HTTP_200_OK, resubmitted.data)
        leave_id = resubmitted.data['leave_request']['public_id']

        self.client.force_authenticate(self.owner)
        listed = self.client.get(reverse('employer-company-leave-requests'))
        self.assertEqual([row['public_id'] for row in listed.data], [leave_id])

        approved = self.client.post(
            reverse('employer-company-leave-approve', kwargs={'public_id': leave_id}),
            {'resource_action': 'handover', 'handover_to': self.owner_profile.public_id},
            format='json',
        )
        self.assertEqual(approved.status_code, status.HTTP_200_OK, approved.data)
        self.leaver_profile.refresh_from_db()
        job.refresh_from_db()
        self.assertIsNone(self.leaver_profile.company)
        self.assertEqual(job.posted_by, self.owner)
        self.assertEqual(job.status, Job.Status.ACTIVE)
        self.assertTrue(
            EmployerCompanyLinkEvent.objects.filter(
                recruiter=self.leaver_profile,
                event_type=EmployerCompanyLinkEvent.EventType.MEMBER_LEFT,
            ).exists()
        )
        self.assertTrue(
            EmployerNotification.objects.filter(
                recipient=self.leaver,
                event_type=EmployerNotification.EventType.COMPANY_LEAVE_APPROVED,
            ).exists()
        )

    def test_expired_leave_request_auto_completes_after_72_hours(self):
        from datetime import timedelta

        from django.utils import timezone

        from apps.jobs.models import Job

        job = Job.objects.create(
            posted_by=self.leaver,
            company=self.company_a,
            title='Tin tự đóng sau 72h',
            description='d',
            status=Job.Status.ACTIVE,
        )
        self.client.force_authenticate(self.leaver)
        created = self.client.post(reverse('employer-company-leave-mine'), {}, format='json')
        leave_id = created.data['leave_request']['public_id']
        CompanyLeaveRequest.objects.filter(public_id=leave_id).update(
            auto_approve_at=timezone.now() - timedelta(minutes=5)
        )

        processed = process_due_company_leave_requests()
        self.assertEqual(processed, 1)
        self.leaver_profile.refresh_from_db()
        job.refresh_from_db()
        leave = CompanyLeaveRequest.objects.get(public_id=leave_id)
        self.assertIsNone(self.leaver_profile.company)
        self.assertEqual(job.status, Job.Status.CLOSED)
        self.assertEqual(leave.status, CompanyLeaveRequest.Status.AUTO_APPROVED)
        self.assertTrue(
            EmployerCompanyLinkEvent.objects.filter(
                recruiter=self.leaver_profile,
                event_type=EmployerCompanyLinkEvent.EventType.MEMBER_AUTO_LEFT,
            ).exists()
        )

    def test_departed_recruiter_moving_to_company_b_cannot_see_company_a_data(self):
        from datetime import timedelta

        from django.utils import timezone

        from apps.applications.selectors import (
            application_cv_reader_queryset,
            employer_applications_queryset,
        )
        from apps.applications.services import create_application_record
        from apps.campaigns.models import RecruitmentCampaign
        from apps.campaigns.selectors import campaign_list_queryset
        from apps.cv_templates.tests.factories import (
            fill_cv_for_application,
            make_published_template,
        )
        from apps.cvs.services import create_user_cv
        from apps.jobs.models import Job
        from apps.jobs.selectors import employer_job_list_queryset
        from apps.jobs.tests.factories import open_visibility_window
        from apps.messaging.domain import Role
        from apps.messaging.models import Conversation, InterviewAppointment
        from apps.messaging.selectors import conversations_for, recruiter_interviews_queryset

        candidate = User.objects.create_user(
            email='candidate-iso@example.com',
            password='Password@123',
            role=User.Role.CANDIDATE,
            email_verified=True,
            full_name='Ứng viên Isolation',
        )
        template, _version = make_published_template('Isolation template')
        cv = create_user_cv(actor=candidate, title='CV Isolation', template=template)
        fill_cv_for_application(cv, candidate)
        old_job = Job.objects.create(
            posted_by=self.leaver,
            company=self.company_a,
            title='Company A Job',
            description='d',
            status=Job.Status.ACTIVE,
            **open_visibility_window(),
        )
        old_campaign = RecruitmentCampaign.objects.create(
            owner=self.leaver_profile,
            company=self.company_a,
            name='Company A Campaign',
            status=RecruitmentCampaign.Status.ACTIVE,
        )
        old_application = create_application_record(candidate=candidate, job=old_job, cv=cv)
        old_conversation = Conversation.objects.create(
            job=old_job,
            company=self.company_a,
            candidate=candidate,
            origin=Conversation.Origin.APPLICATION,
        )
        old_interview = InterviewAppointment.objects.create(
            conversation=old_conversation,
            application=old_application,
            starts_at=timezone.now() + timedelta(days=2),
            duration_minutes=45,
            mode=InterviewAppointment.Mode.ONLINE,
            meeting_url='https://meet.example.com/a',
            status=InterviewAppointment.Status.ACCEPTED,
        )

        # Owner removes leaver with close_open so posted_by/recruiter remain self.leaver on Company A.
        self.client.force_authenticate(self.owner)
        removed = self.client.post(
            reverse('employer-company-member-remove', args=[self.leaver_profile.public_id]),
            {'reason': 'Chuyển sang công ty B', 'resource_action': 'close_open'},
            format='json',
        )
        self.assertEqual(removed.status_code, status.HTTP_204_NO_CONTENT)
        old_interview.refresh_from_db()
        self.assertEqual(old_interview.status, InterviewAppointment.Status.CANCELLED)

        # Leaver now links the same RecruiterProfile to Company B as verified owner.
        company_b = Company.objects.create(company_name='Company B', created_by=self.leaver)
        RecruiterProfile.objects.filter(pk=self.leaver_profile.pk).update(
            company=company_b,
            company_role=RecruiterProfile.CompanyRole.OWNER,
        )
        make_verified_representative(self.leaver, company=company_b)

        self.assertEqual(
            list(employer_job_list_queryset(self.leaver).values_list('pk', flat=True)), []
        )
        self.assertEqual(list(campaign_list_queryset(self.leaver).values_list('pk', flat=True)), [])
        self.assertEqual(
            list(employer_applications_queryset(self.leaver).values_list('pk', flat=True)), []
        )
        self.assertFalse(
            application_cv_reader_queryset(self.leaver).filter(pk=old_application.pk).exists()
        )
        self.assertEqual(
            list(conversations_for(self.leaver, Role.RECRUITER).values_list('pk', flat=True)),
            [],
        )
        self.assertEqual(
            list(recruiter_interviews_queryset(self.leaver).values_list('pk', flat=True)), []
        )
        self.assertTrue(old_campaign.pk)
