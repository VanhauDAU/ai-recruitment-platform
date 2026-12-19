from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse

from apps.accounts.models import User
from apps.employers.models import Company
from apps.employers.tests.factories import make_employer_ready
from apps.jobs.models import Job

from .factories import open_visibility_window

SHELL = (
    '<!doctype html><html lang="en"><head><title data-seo-default>Old</title>'
    '</head><body><div id="root"></div></body></html>'
)


@override_settings(FRONTEND_SHELL_HTML=SHELL)
class JobSeoTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        employer = User.objects.create_user(
            email='seo-employer@example.com',
            password='Password@123',
            role=User.Role.EMPLOYER,
        )
        cls.company = Company.objects.create(
            company_name='Công ty SEO',
            website_url='https://company.example',
            created_by=employer,
        )
        make_employer_ready(employer, company=cls.company, candidate_data=True)
        cls.job = Job.objects.create(
            posted_by=employer,
            company=cls.company,
            title='Kỹ sư Backend',
            description='<p>Xây dựng hệ thống & an toàn.</p>',
            employment_type=Job.EmploymentType.FULL_TIME,
            salary_type=Job.SalaryType.RANGE,
            salary_min=20_000_000,
            salary_max=30_000_000,
            status=Job.Status.ACTIVE,
            **open_visibility_window(),
        )
        cls.closed_job = Job.objects.create(
            posted_by=employer,
            company=cls.company,
            title='Tin đã đóng',
            description='Không còn tuyển',
            status=Job.Status.CLOSED,
        )

    def setUp(self):
        cache.clear()

    def test_job_detail_has_canonical_and_job_posting(self):
        response = self.client.get(reverse('seo-job-detail', args=[self.job.slug]))
        html = response.content.decode()

        self.assertEqual(response.status_code, 200)
        self.assertIn(f'http://testserver/viec-lam/{self.job.slug}', html)
        self.assertIn(
            '<title data-seo-managed="server">Tuyển Kỹ sư Backend - Công ty SEO | ProCV</title>',
            html,
        )
        self.assertIn('"@type":"JobPosting"', html)
        self.assertIn('"employmentType":"FULL_TIME"', html)
        self.assertIn('"minValue":20000000.0', html)
        self.assertNotIn('& an toàn', html)

    def test_simulated_company_job_is_noindex_without_job_posting_or_sitemap(self):
        showcase = User.objects.create_user(
            email='ntd@hopthu.procv.site', password='x', role=User.Role.EMPLOYER
        )
        company = Company.objects.create(
            company_name='Công ty Mô phỏng', created_by=showcase, is_showcase=True
        )
        make_employer_ready(showcase, company=company, candidate_data=True)
        job = Job.objects.create(
            posted_by=showcase,
            company=company,
            title='Nhân viên kinh doanh',
            description='Mô tả',
            status=Job.Status.ACTIVE,
            **open_visibility_window(),
        )

        html = self.client.get(reverse('seo-job-detail', args=[job.slug])).content.decode()
        sitemap = self.client.get(reverse('seo-sitemap-jobs'))

        self.assertIn('content="noindex, follow"', html)
        self.assertNotIn('JobPosting', html)
        self.assertIn('BreadcrumbList', html)
        self.assertNotContains(sitemap, job.slug)
        self.assertContains(sitemap, self.job.slug)

    def test_brand_alias_points_to_regular_job_canonical(self):
        response = self.client.get(
            reverse('seo-job-detail-brand', args=[self.company.slug, self.job.slug])
        )

        self.assertContains(
            response,
            f'rel="canonical" href="http://testserver/viec-lam/{self.job.slug}"',
        )

    def test_unavailable_job_is_real_noindex_404_and_absent_from_sitemap(self):
        detail = self.client.get(reverse('seo-job-detail', args=[self.closed_job.slug]))
        sitemap = self.client.get(reverse('seo-sitemap-jobs'))

        self.assertEqual(detail.status_code, 404)
        self.assertEqual(detail['X-Robots-Tag'], 'noindex, nofollow')
        self.assertNotContains(sitemap, self.closed_job.slug)
        self.assertContains(sitemap, self.job.slug)

    def test_unknown_location_is_real_noindex_404(self):
        response = self.client.get('/viec-lam/tai/khong-ton-tai')

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response['X-Robots-Tag'], 'noindex, nofollow')


@override_settings(FRONTEND_SHELL_HTML=SHELL)
class NearbyJobsSeoShellTests(TestCase):
    def test_nearby_page_has_its_own_indexable_metadata_and_allows_geolocation(self):
        response = self.client.get('/viec-lam-gan-ban')

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Việc làm gần tôi')
        self.assertContains(response, 'rel="canonical" href="http://testserver/viec-lam-gan-ban"')
        self.assertIn('geolocation=(self)', response['Permissions-Policy'])
        self.assertContains(self.client.get('/sitemaps/static.xml'), '/viec-lam-gan-ban')
