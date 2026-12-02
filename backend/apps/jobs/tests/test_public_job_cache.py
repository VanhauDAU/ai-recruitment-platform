"""Cache có phiên bản của các bề mặt tin công khai (danh sách, nổi bật, chi tiết, gần tôi)."""

from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.employers.models import Company
from apps.employers.tests.factories import make_employer_ready
from common.api.caching import public_cache_version

from ..domain.listing import (
    BEST_JOBS_ROTATION_BUCKETS,
    PUBLIC_JOB_LIST_CACHE,
    best_jobs_rotation_bucket,
)
from ..models import Job
from .factories import open_visibility_window


class BestJobsRotationBucketTests(APITestCase):
    def test_same_seed_same_bucket_and_bucket_names_are_stable(self):
        bucket = best_jobs_rotation_bucket('visit-a')
        self.assertEqual(bucket, best_jobs_rotation_bucket('visit-a'))
        self.assertEqual(best_jobs_rotation_bucket(bucket), bucket)
        buckets = {best_jobs_rotation_bucket(f'seed-{index}') for index in range(200)}
        self.assertLessEqual(len(buckets), BEST_JOBS_ROTATION_BUCKETS)
        self.assertGreater(len(buckets), 1)


class PublicJobCacheTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='cache-employer@example.com',
            password='Password@123',
            role=User.Role.EMPLOYER,
        )
        self.company = Company.objects.create(company_name='Cache Co', created_by=self.user)
        make_employer_ready(self.user, company=self.company, candidate_data=True)
        self.job = Job.objects.create(
            posted_by=self.user,
            company=self.company,
            title='Cached job',
            description='Description',
            status=Job.Status.ACTIVE,
            **open_visibility_window(),
        )

    def test_second_identical_request_is_served_from_cache(self):
        with CaptureQueriesContext(connection) as uncached:
            first = self.client.get(reverse('job-list'))
        with CaptureQueriesContext(connection) as cached:
            second = self.client.get(reverse('job-list'))
        self.assertEqual(first.content, second.content)
        # Chỉ còn truy vấn của middleware chung; danh sách, đếm và huy hiệu không chạy lại.
        self.assertLessEqual(len(cached), 1)
        self.assertGreater(len(uncached), len(cached) + 3)
        self.assertNotIn('public', second.get('Cache-Control', ''))

    def test_hiding_a_job_removes_it_from_the_cached_list_at_once(self):
        self.assertEqual(self.client.get(reverse('job-list')).data['count'], 1)
        self.job.status = Job.Status.CLOSED
        self.job.save(update_fields=['status'])
        self.assertEqual(self.client.get(reverse('job-list')).data['count'], 0)

    def test_visitor_reads_and_impressions_do_not_invalidate_the_cache(self):
        version = public_cache_version(PUBLIC_JOB_LIST_CACHE)
        self.client.get(reverse('job-list'))
        self.client.get(reverse('job-detail', kwargs={'slug': self.job.slug}))
        self.client.post(
            reverse('job-impression-batch-create'), {'slugs': [self.job.slug]}, format='json'
        )
        self.assertEqual(public_cache_version(PUBLIC_JOB_LIST_CACHE), version)
