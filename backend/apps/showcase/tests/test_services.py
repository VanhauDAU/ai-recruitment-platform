import random
from datetime import timedelta
from unittest.mock import patch

from django.test import TestCase, override_settings
from django.utils import timezone

from apps.accounts.models import User
from apps.applications.models import Application
from apps.applications.services import create_application_record
from apps.blog.models import Post, PostCategory
from apps.candidates.models import CandidateProfile
from apps.cv_templates.tests.factories import fill_cv_for_application, make_published_template
from apps.cvs.services import create_user_cv
from apps.employers.models import Company, CompanyImage, Industry, RecruiterProfile
from apps.employers.services import recruiter_readiness_state
from apps.employers.tests.factories import make_employer_ready
from apps.jobs.models import Job, publicly_available_job_filter
from apps.jobs.tests.factories import open_visibility_window
from apps.messaging.models import Conversation, InterviewAppointment
from apps.messaging.services import respond_to_interview
from apps.sitecontent.models import Banner

from ..domain.blog_posts.catalog import POSTS
from ..domain.companies import SECTORS
from ..models import ShowcasePlannedCompany
from ..services import (
    create_showcase_candidate,
    employer_roster,
    materialize_due_plans,
    naturalize,
    post_job,
    publish_next_post,
    remaining_posts,
    run_tick,
    schedule_companies,
)
from ..services.accounts import is_showcase_user
from ..services.pipeline import recruiter_step, reply_to_recruiters, submit_application


class FirstChoice(random.Random):
    """Ngẫu nhiên có kiểm soát: luôn chọn phần tử đầu, ``random()`` cố định."""

    def __init__(self, value=0.05):
        super().__init__(0)
        self.value = value

    def random(self):
        return self.value

    def choice(self, seq):
        return seq[0]


@override_settings(SHOWCASE_EMAIL_DOMAIN='hopthu.procv.site')
class ShowcaseWorld(TestCase):
    """Một công ty mô phỏng có tin, một ứng viên mô phỏng có CV."""

    @classmethod
    def setUpTestData(cls):
        for sector in SECTORS:
            for name in sector.industries:
                Industry.objects.get_or_create(name=name)
        cls.template, _version = make_published_template('Showcase template')
        cls.recruiter = User.objects.create_user(
            email='thu.tran@hopthu.procv.site',
            password=None,
            role=User.Role.EMPLOYER,
            full_name='Trần Thu Hằng',
        )
        cls.company = Company.objects.create(
            company_name='Công ty Cổ phần Logistics Kirra',
            address='Tầng 5, số 10 Duy Tân, Hà Nội',
            created_by=cls.recruiter,
            is_showcase=True,
        )
        make_employer_ready(cls.recruiter, company=cls.company, candidate_data=True)
        cls.source_job = Job.objects.create(
            posted_by=cls.recruiter,
            company=cls.company,
            title='Nhân viên kho',
            description='<p>Quản lý xuất nhập kho.</p>',
            salary_type=Job.SalaryType.RANGE,
            salary_min=9_000_000,
            salary_max=12_000_000,
            status=Job.Status.ACTIVE,
            **open_visibility_window(),
        )
        cls.candidate = cls.make_candidate('minh.nguyen@hopthu.procv.site', 'Nguyễn Văn Minh')

    @classmethod
    def make_candidate(cls, email, name):
        user = User.objects.create_user(
            email=email, password=None, role=User.Role.CANDIDATE, full_name=name
        )
        user.email_verified = True
        user.save(update_fields=['email_verified'])
        cv = create_user_cv(actor=user, title=f'CV {name}', template=cls.template)
        fill_cv_for_application(cv, user, full_name=name, email=email)
        return user

    def setUp(self):
        super().setUp()
        for patcher in (
            patch('apps.realtime.services.publish.get_channel_layer', return_value=None),
            patch('apps.showcase.services.media.fetch_public_file', return_value=b'jpeg'),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)


class PlannedCompanyTests(ShowcaseWorld):
    def test_plan_gives_login_passwords_then_materializes_ready_company(self):
        now = timezone.now()
        [(plan, passwords)] = schedule_companies(random.Random(5), [now + timedelta(hours=2)])
        self.assertEqual(len(passwords), len(plan.spec['recruiters']))
        self.assertFalse(User.objects.filter(email__in=passwords).exists())

        self.assertEqual(materialize_due_plans(random.Random(5), now=now), [])
        [company] = materialize_due_plans(random.Random(5), now=now + timedelta(hours=3))

        plan.refresh_from_db()
        self.assertEqual(plan.company, company)
        self.assertTrue(company.is_showcase)
        self.assertTrue(company.logo_url.startswith('showcase/logos/'))
        self.assertTrue(company.cover_image_url.startswith('showcase/stock/pexels-'))
        self.assertTrue(company.company_industries.filter(is_primary=True).exists())
        for email, password in passwords.items():
            user = User.objects.get(email=email)
            self.assertTrue(user.check_password(password))
            self.assertTrue(is_showcase_user(user))
            _recruiter, readiness = recruiter_readiness_state(user)
            self.assertTrue(readiness['candidate_data_access'])

        job = post_job(random.Random(6), company, now=timezone.now())
        self.assertEqual(job.title, self.source_job.title)
        self.assertTrue(Job.objects.filter(publicly_available_job_filter(), pk=job.pk).exists())


class CandidateTests(ShowcaseWorld):
    def test_new_candidate_has_profile_and_published_cv(self):
        user, cv = create_showcase_candidate(random.Random(8), now=timezone.now())
        self.assertTrue(user.email.endswith('@hopthu.procv.site'))
        self.assertFalse(user.has_usable_password())
        self.assertEqual(cv.lifecycle_status, cv.LifecycleStatus.PUBLISHED)
        self.assertTrue(cv.is_default)
        user.refresh_from_db()
        self.assertTrue(CandidateProfile.objects.get(user=user).job_preferences_configured)


class PipelineTests(ShowcaseWorld):
    def test_application_walks_from_submission_to_offer(self):
        rnd = FirstChoice()
        application = submit_application(rnd, now=timezone.now())
        self.assertEqual(application.job, self.source_job)
        later = timezone.now() + timedelta(hours=5)

        def step():
            fresh = Application.objects.select_related(
                'job__posted_by', 'job__company', 'candidate'
            ).get(pk=application.pk)
            recruiter_step(rnd, fresh, later)
            return Application.objects.get(pk=application.pk)

        self.assertEqual(step().status, Application.Status.VIEWED)
        self.assertEqual(step().status, Application.Status.SHORTLISTED)
        step()  # nhắn mở đầu
        conversation = Conversation.objects.get(job=self.source_job, candidate=self.candidate)
        self.assertEqual(conversation.last_sender_role, 'recruiter')
        self.assertEqual(reply_to_recruiters(rnd, 5, now=later + timedelta(hours=3)), 1)
        self.assertEqual(step().status, Application.Status.INTERVIEWED)
        interview = InterviewAppointment.objects.get(application=application)
        respond_to_interview(self.candidate, interview.public_id, 'accept')

        # Buổi phỏng vấn đã diễn ra từ hôm kia: lời cảm ơn rồi mới tới quyết định.
        started = timezone.now() - timedelta(days=2)
        InterviewAppointment.objects.filter(pk=interview.pk).update(starts_at=started)
        after = timezone.now()
        step_at(rnd, application, after)
        thanked = conversation.messages.filter(sender_role='recruiter', kind='text')
        self.assertEqual(thanked.count(), 3)
        final = step_at(rnd, application, after)
        self.assertEqual(final.status, Application.Status.ACCEPTED)

    def test_real_candidates_are_never_processed(self):
        real = self.make_candidate('real.person@gmail.com', 'Người Thật')
        cv = real.cvs.get()
        application = create_application_record(candidate=real, job=self.source_job, cv=cv)
        run_tick(
            now=timezone.now() + timedelta(days=1),
            rnd=random.Random(1),
            force=True,
            targets=_busy_targets(),
        )
        application.refresh_from_db()
        self.assertEqual(application.status, Application.Status.SUBMITTED)
        self.assertFalse(Conversation.objects.filter(candidate=real).exists())

    def test_tick_is_noop_until_admin_enables_it(self):
        self.assertEqual(run_tick(), {})


def step_at(rnd, application, now):
    fresh = Application.objects.select_related('job__posted_by', 'job__company', 'candidate').get(
        pk=application.pk
    )
    recruiter_step(rnd, fresh, now)
    return Application.objects.get(pk=application.pk)


def _busy_targets():
    from ..domain.schedule import DailyTargets

    return DailyTargets(
        companies_per_week=0,
        jobs=0,
        candidates=0,
        applications=0,
        recruiter_actions=500,
        candidate_messages=0,
        blog_posts_per_week=0,
    )


class AdoptionAndRosterTests(ShowcaseWorld):
    def test_naturalize_renames_real_brand_and_demo_traces(self):
        legacy = User.objects.create_user(
            email='company1@demo.local', password='demo12345', role=User.Role.EMPLOYER,
            full_name='FPT Software',
        )  # fmt: skip
        company = Company.objects.create(
            company_name='FPT Software', slug='fpt-software-demo-1', created_by=legacy
        )
        make_employer_ready(legacy, company=company, candidate_data=True)
        job = Job.objects.create(
            posted_by=legacy,
            company=company,
            title='Kỹ sư SRE - FPT Cloud',
            description='<p>Vận hành hạ tầng cho khách hàng của FPT Software.</p>',
            status=Job.Status.ACTIVE,
            **open_visibility_window(),
        )
        real = User.objects.create_user(
            email='owner@gmail.com', password='x', role=User.Role.EMPLOYER
        )
        real_company = Company.objects.create(
            company_name='Công ty Thật', slug='cong-ty-that', created_by=real
        )
        make_employer_ready(real, company=real_company, candidate_data=True)

        CompanyImage.objects.create(company=company, image_url='demo-seed/fpt.jpg')
        banner = Banner.objects.create(
            title='Quảng cáo FPT', cta_url='https://procv.site/cong-ty/fpt-software-demo-1'
        )
        admin = User.objects.create_user(
            email='admin-root@demo.local',
            password='x',
            role=User.Role.ADMIN,
            full_name='Superuser Demo',
        )

        preview = naturalize(random.Random(1), today=timezone.localdate(), apply=False)
        self.assertIn('Superuser Demo', preview['demo_names'])
        self.assertIn('FPT Software', preview['rebrand'])
        company.refresh_from_db()
        self.assertEqual(company.company_name, 'FPT Software')

        naturalize(random.Random(1), today=timezone.localdate(), apply=True)
        company.refresh_from_db()
        legacy.refresh_from_db()
        real_company.refresh_from_db()
        self.assertTrue(company.is_showcase)
        self.assertNotIn('FPT', company.company_name)
        self.assertNotIn('demo', company.slug)
        self.assertTrue(legacy.email.endswith('@hopthu.procv.site'))
        self.assertNotEqual(legacy.full_name, 'FPT Software')
        job.refresh_from_db()
        brand = company.trade_name or company.company_name
        self.assertEqual(job.title, f'Kỹ sư SRE - {brand} Cloud')
        self.assertNotIn('FPT', job.description + job.slug.upper())
        self.assertFalse(company.images.exists())
        banner.refresh_from_db()
        self.assertEqual(banner.cta_url, f'https://procv.site/cong-ty/{company.slug}')
        self.assertEqual(banner.title, f'Quảng cáo {brand}')
        admin.refresh_from_db()
        self.assertEqual((admin.full_name, admin.email), ('Superuser', 'admin-root@demo.local'))
        self.assertFalse(real_company.is_showcase)
        self.assertEqual(real.email, User.objects.get(pk=real.pk).email)

    def test_roster_resets_only_simulated_passwords(self):
        real = User.objects.create_user(
            email='owner@gmail.com', password='Real@123', role=User.Role.EMPLOYER
        )
        real_company = Company.objects.create(company_name='Công ty Thật', created_by=real)
        make_employer_ready(real, company=real_company, candidate_data=True)

        rows = {row['email']: row for row in employer_roster(reset_passwords=True)}

        showcase_row = rows[self.recruiter.email]
        self.recruiter.refresh_from_db()
        self.assertTrue(self.recruiter.check_password(showcase_row['password']))
        self.assertTrue(showcase_row['can_edit_page'])
        self.assertEqual(rows[real.email]['password'], '')
        real.refresh_from_db()
        self.assertTrue(real.check_password('Real@123'))
        self.assertEqual(ShowcasePlannedCompany.objects.count(), 0)
        self.assertTrue(
            RecruiterProfile.objects.filter(user=self.recruiter, company=self.company).exists()
        )


class BlogTests(TestCase):
    def setUp(self):
        patcher = patch('apps.showcase.services.media.fetch_public_file', return_value=b'jpeg')
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_publishes_bank_posts_in_order_without_repeating(self):
        User.objects.create_user(
            email='admin@procv.test', password='x', role=User.Role.ADMIN, is_staff=True
        )
        for slug in {post['category'] for post in POSTS[:2]}:
            PostCategory.objects.create(name=slug, slug=slug)

        first = publish_next_post(random.Random(1), now=timezone.now())
        second = publish_next_post(random.Random(1), now=timezone.now())

        self.assertEqual([first.slug, second.slug], [POSTS[0]['slug'], POSTS[1]['slug']])
        self.assertEqual(first.status, Post.Status.PUBLISHED)
        self.assertTrue(first.tags.exists())
        self.assertNotEqual(first.thumbnail_url, second.thumbnail_url)
        self.assertEqual(remaining_posts(), len(POSTS) - 2)
