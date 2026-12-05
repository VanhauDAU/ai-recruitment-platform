"""Kiểm tra đẩy sự kiện realtime cho lịch phỏng vấn và đánh giá phía NTD."""

from datetime import timedelta
from unittest.mock import patch

from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.realtime.domain import (
    EMPLOYER_INTERVIEW_CHANGED,
    EMPLOYER_REVIEW_CHANGED,
    company_group,
)

from ..models import InterviewAppointment
from .factories import ConnectFixture

SCORE = {'recommendation': 'yes', 'rating': 4, 'strengths': 'Tốt', 'concerns': ''}


class RecordingLayer:
    def __init__(self):
        self.sent = []

    async def group_send(self, group, message):
        self.sent.append((group, message))


class EmployerInterviewRealtimeTests(ConnectFixture, APITestCase):
    def setUp(self):
        super().setUp()
        self.layer = RecordingLayer()
        patcher = patch('apps.realtime.services.publish.get_channel_layer', return_value=self.layer)
        patcher.start()
        self.addCleanup(patcher.stop)

    def company_events(self):
        target = company_group(self.company.pk)
        return [message['event'] for group, message in self.layer.sent if group == target]

    def schedule(self):
        self.login(self.recruiter)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(
                reverse('employer-interviews'),
                {
                    'application': self.application.public_id,
                    'round_name': 'Vòng 1',
                    'starts_at': (timezone.now() + timedelta(days=2)).isoformat(),
                    'duration_minutes': 60,
                    'mode': 'online',
                    'meeting_url': 'https://meet.example.com/room-1',
                },
                format='json',
            )
        self.assertEqual(response.status_code, 201, response.data)
        return response.data['public_id']

    def test_schedule_respond_update_and_cancel_emit_interview_hints(self):
        itv_id = self.schedule()
        self.assertIn(
            {
                'type': EMPLOYER_INTERVIEW_CHANGED,
                'application_public_id': self.application.public_id,
                'interview_public_id': itv_id,
            },
            self.company_events(),
        )

        # Ứng viên nhận lịch
        self.layer.sent.clear()
        self.login(self.candidate)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(
                reverse('candidate-interview-respond', args=[itv_id]),
                {'action': 'accept'},
                format='json',
            )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn(
            {
                'type': EMPLOYER_INTERVIEW_CHANGED,
                'application_public_id': self.application.public_id,
                'interview_public_id': itv_id,
            },
            self.company_events(),
        )

        # HR sửa chi tiết
        self.layer.sent.clear()
        self.login(self.recruiter)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.patch(
                reverse('employer-interview', args=[itv_id]),
                {'round_name': 'Vòng kỹ thuật'},
                format='json',
            )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn(
            {
                'type': EMPLOYER_INTERVIEW_CHANGED,
                'application_public_id': self.application.public_id,
                'interview_public_id': itv_id,
            },
            self.company_events(),
        )

        # HR hủy lịch
        self.layer.sent.clear()
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(
                reverse('employer-interview-cancel', args=[itv_id]),
                {'note': 'Đổi kế hoạch'},
                format='json',
            )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn(
            {
                'type': EMPLOYER_INTERVIEW_CHANGED,
                'application_public_id': self.application.public_id,
                'interview_public_id': itv_id,
            },
            self.company_events(),
        )

    def test_end_interview_and_reviews_emit_realtime_hints_including_link_edits(self):
        itv_id = self.schedule()
        InterviewAppointment.objects.filter(public_id=itv_id).update(
            status='accepted', starts_at=timezone.now() - timedelta(minutes=15)
        )

        # Kết thúc sớm -> interview changed
        self.layer.sent.clear()
        self.login(self.recruiter)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(reverse('employer-interview-end', args=[itv_id]))
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn(
            {
                'type': EMPLOYER_INTERVIEW_CHANGED,
                'application_public_id': self.application.public_id,
                'interview_public_id': itv_id,
            },
            self.company_events(),
        )

        # HR tự chấm vòng -> review changed
        self.layer.sent.clear()
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.put(
                reverse('employer-interview-review-mine', args=[itv_id]), SCORE, format='json'
            )
        self.assertEqual(response.status_code, 200, response.data)
        expected_round_review = {
            'type': EMPLOYER_REVIEW_CHANGED,
            'application_public_id': self.application.public_id,
            'interview_public_id': itv_id,
        }
        self.assertIn(expected_round_review, self.company_events())

        # Tạo link chấm cho vòng -> review changed
        self.layer.sent.clear()
        with self.captureOnCommitCallbacks(execute=True):
            invite = self.client.post(
                reverse('recruiter-application-review-links', args=[self.application.public_id]),
                {'reviewer_name': 'Tuấn', 'email': 'tuan@acme.vn', 'interview': itv_id},
                format='json',
            )
        self.assertEqual(invite.status_code, 201, invite.data)
        self.assertIn(expected_round_review, self.company_events())
        token = invite.data['results'][0]['url'].rstrip('/').rsplit('/', 1)[-1]

        # Người chấm gửi phiếu lần đầu và sửa lại phiếu -> cả 2 lần đều phát review changed
        self.client.credentials()
        for recommendation in ('yes', 'strong_yes'):
            self.layer.sent.clear()
            with self.captureOnCommitCallbacks(execute=True):
                res = self.client.put(
                    reverse('public-application-review', args=[token]),
                    {**SCORE, 'recommendation': recommendation},
                    format='json',
                )
            self.assertEqual(res.status_code, 200, res.data)
            self.assertIn(expected_round_review, self.company_events())

        # HR chấm phiếu Sàng lọc -> review changed
        self.layer.sent.clear()
        self.login(self.recruiter)
        with self.captureOnCommitCallbacks(execute=True):
            res = self.client.put(
                reverse(
                    'recruiter-application-screening-review', args=[self.application.public_id]
                ),
                SCORE,
                format='json',
            )
        self.assertEqual(res.status_code, 200, res.data)
        self.assertIn(
            {
                'type': EMPLOYER_REVIEW_CHANGED,
                'application_public_id': self.application.public_id,
            },
            self.company_events(),
        )
