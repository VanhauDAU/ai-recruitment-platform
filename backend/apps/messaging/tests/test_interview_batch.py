"""Đặt lịch nhiều hồ sơ một lần và bộ lọc của bộ chọn "Đặt lịch cho hồ sơ nào?"."""

from datetime import timedelta

from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.applications.models import Application
from apps.applications.services import create_application_record
from apps.cv_templates.tests.factories import fill_cv_for_application, make_published_template
from apps.cvs.services import create_user_cv

from ..domain import MAX_BATCH_INTERVIEWS
from ..models import InterviewAppointment
from .factories import ConnectFixture, User


def _at(**delta):
    return (timezone.now() + timedelta(**delta)).isoformat()


class TwoApplicationsFixture(ConnectFixture):
    """Hai ứng viên nộp vào cùng một tin của NTD."""

    def setUp(self):
        super().setUp()
        self.second = User.objects.create_user(
            email='connect-uv2@example.com',
            password='x',
            role='candidate',
            email_verified=True,
            full_name='Trần Thị B',
        )
        template, _version = make_published_template('Connect template 2')
        cv = create_user_cv(actor=self.second, title='CV B', template=template)
        fill_cv_for_application(cv, self.second)
        self.other_application = create_application_record(
            candidate=self.second, job=self.job, cv=cv
        )

    def batch(self, slots, **overrides):
        self.login(self.recruiter)
        payload = {
            'round_name': 'Vòng 1',
            'duration_minutes': 30,
            'mode': 'onsite',
            'location': 'Tầng 5',
            'slots': slots,
            **overrides,
        }
        return self.client.post(reverse('employer-interview-batch'), payload, format='json')


class InterviewBatchTests(TwoApplicationsFixture, APITestCase):
    def test_each_application_gets_its_own_time_and_invite(self):
        base = timezone.now().replace(microsecond=0) + timedelta(days=2)
        first, second = base.isoformat(), (base + timedelta(minutes=30)).isoformat()
        response = self.batch(
            [
                {'application': self.application.public_id, 'starts_at': first},
                {'application': self.other_application.public_id, 'starts_at': second},
            ]
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['created'], 2)
        self.assertEqual(
            [row['application'] for row in response.data['results']],
            [self.application.public_id, self.other_application.public_id],
        )
        self.assertTrue(
            all(row['interview'] and not row['error'] for row in response.data['results'])
        )
        interviews = InterviewAppointment.objects.order_by('starts_at')
        self.assertEqual(
            [item.application_id for item in interviews],
            [self.application.pk, self.other_application.pk],
        )
        self.assertEqual({item.location for item in interviews}, {'Tầng 5'})
        self.assertEqual(interviews[1].starts_at - interviews[0].starts_at, timedelta(minutes=30))
        self.application.refresh_from_db()
        self.assertEqual(self.application.status, Application.Status.INTERVIEWED)

    def test_one_failure_does_not_block_the_others(self):
        self.other_application.status = Application.Status.REJECTED
        self.other_application.save(update_fields=['status'])

        response = self.batch(
            [
                {'application': self.application.public_id, 'starts_at': _at(days=1)},
                {'application': self.other_application.public_id, 'starts_at': _at(days=1)},
            ]
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['created'], 1)
        failed = response.data['results'][1]
        self.assertIsNone(failed['interview'])
        self.assertIn('đang xét tuyển', failed['error'])
        self.assertEqual(InterviewAppointment.objects.count(), 1)

    def test_shared_fields_are_checked_once_before_sending(self):
        response = self.batch(
            [{'application': self.application.public_id, 'starts_at': _at(days=1)}], location=''
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('location', response.data)
        self.assertFalse(InterviewAppointment.objects.exists())

    def test_slots_are_unique_and_bounded(self):
        slot = {'application': self.application.public_id, 'starts_at': _at(days=1)}
        self.assertEqual(self.batch([slot, slot]).status_code, 400)
        self.assertEqual(self.batch([]).status_code, 400)
        many = [
            {'application': f'app_{index}', 'starts_at': _at(days=1)}
            for index in range(MAX_BATCH_INTERVIEWS + 1)
        ]
        self.assertEqual(self.batch(many).status_code, 400)

    def test_outsider_cannot_schedule_someone_elses_application(self):
        self.login(self.outsider)
        response = self.client.post(
            reverse('employer-interview-batch'),
            {
                'duration_minutes': 30,
                'mode': 'online',
                'meeting_url': 'https://meet.example.com/x',
                'slots': [{'application': self.application.public_id, 'starts_at': _at(days=1)}],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['created'], 0)
        self.assertTrue(response.data['results'][0]['error'])
        self.assertFalse(InterviewAppointment.objects.exists())


class SchedulePickerFilterTests(TwoApplicationsFixture, APITestCase):
    def list(self, **params):
        self.login(self.recruiter)
        response = self.client.get(reverse('recruiter-application-list'), params)
        self.assertEqual(response.status_code, 200, response.data)
        return [row['public_id'] for row in response.data['results']]

    def test_interview_filter_splits_scheduled_from_unscheduled(self):
        self.batch([{'application': self.application.public_id, 'starts_at': _at(days=1)}])

        self.assertEqual(self.list(interview='scheduled'), [self.application.public_id])
        self.assertEqual(self.list(interview='none'), [self.other_application.public_id])
        self.assertEqual(len(self.list()), 2)

    def test_past_or_cancelled_rounds_do_not_count_as_scheduled(self):
        self.batch([{'application': self.application.public_id, 'starts_at': _at(days=1)}])
        InterviewAppointment.objects.update(starts_at=timezone.now() - timedelta(hours=2))

        self.assertEqual(self.list(interview='scheduled'), [])
        self.assertEqual(len(self.list(interview='none')), 2)

    def test_min_score_without_ai_scores_returns_nothing(self):
        self.assertEqual(self.list(min_score=65), [])
        # Giá trị không hợp lệ bị bỏ qua thay vì lỗi.
        self.assertEqual(len(self.list(min_score='abc')), 2)

    def test_list_rows_carry_phone_and_preferred_locations(self):
        self.login(self.recruiter)
        row = self.client.get(reverse('recruiter-application-list')).data['results'][0]
        self.assertIn('contact_phone', row)
        self.assertIsInstance(row['preferred_location_names'], list)
