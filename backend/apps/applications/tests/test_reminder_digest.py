"""Email tổng hợp nhắc NTD: tối đa một email mỗi người nhận mỗi ngày, chuông giữ nguyên."""

from datetime import datetime, time, timedelta

from django.core import mail
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from apps.employers.models import EmployerNotification, EmployerNotificationPreference
from apps.employers.services import (
    mark_all_employer_notifications_read,
    update_employer_notification_preference,
)
from apps.jobs.models import Job
from common.email import DeliveryHooks, use_delivery_hooks
from common.vietnam_time import VIETNAM_TZ, vietnam_now

from ..models import Application
from ..services import send_interview_decision_reminders, send_recruiter_reminder_digests
from ..services.automatic_rejection import send_due_application_reminders
from .test_services import create_status_application


def next_delivery(after):
    """Lượt beat đầu tiên sau mốc 08:00 (giờ Việt Nam) kế tiếp ``after``."""
    local = vietnam_now(after)
    boundary = datetime.combine(local.date(), time(hour=8), VIETNAM_TZ)
    if boundary <= local:
        boundary += timedelta(days=1)
    return boundary + timedelta(minutes=5)


class RecruiterReminderDigestTests(TestCase):
    def setUp(self):
        self.candidate, self.employer, first = create_status_application('digest')
        # Ngôn ngữ mặc định lấy theo ngôn ngữ đang bật khi tạo user: cố định để test ổn định.
        self.employer.preferred_language = 'vi'
        self.employer.save(update_fields=['preferred_language'])
        self.applications = [first, *(self.apply(first, f'Digest Job {index}') for index in (2, 3))]
        now = timezone.now()
        # Tin 1 và 2: ứng viên chờ kết quả phỏng vấn; tin 3: hồ sơ sắp tự từ chối.
        Application.objects.filter(pk__in=[item.pk for item in self.applications[:2]]).update(
            status=Application.Status.INTERVIEWED, interviewed_at=now - timedelta(days=4)
        )
        third = self.applications[2].job
        Job.objects.filter(pk=third.pk).update(
            auto_reject_stale_applications=True, auto_reject_after_days=21
        )
        Application.objects.filter(pk=self.applications[2].pk).update(
            applied_at=now - timedelta(days=19)
        )

    def apply(self, source, title):
        job = Job.objects.create(
            posted_by=self.employer,
            company=source.job.company,
            title=title,
            description='Digest reminder job.',
        )
        return Application.objects.create(
            candidate=self.candidate,
            job=job,
            cv=source.cv,
            submitted_cv_version=source.submitted_cv_version,
            submitted_cv_title=source.submitted_cv_title,
            submitted_cv_source=source.submitted_cv_source,
        )

    def remind(self):
        send_interview_decision_reminders()
        send_due_application_reminders()
        return next_delivery(timezone.now())

    def test_one_email_per_recipient_per_day_whatever_the_number_of_jobs(self):
        delivery = self.remind()

        before_hour = send_recruiter_reminder_digests(now=delivery - timedelta(minutes=10))
        first = send_recruiter_reminder_digests(now=delivery)
        later_same_day = send_recruiter_reminder_digests(now=delivery + timedelta(hours=3))

        self.assertEqual((before_hour, first, later_same_day), (0, 1, 0))
        # Chuông giữ nguyên: một chuông mỗi tin.
        self.assertEqual(
            EmployerNotification.objects.filter(
                recipient=self.employer, event_type='application_awaiting_reply'
            ).count(),
            3,
        )
        [email] = mail.outbox
        self.assertEqual(email.to, [self.employer.email])
        self.assertIn('3 tin tuyển dụng', email.subject)
        for application in self.applications:
            self.assertIn(application.job.title, email.body)
        self.assertIn('1 ứng viên chờ kết quả phỏng vấn', email.body)
        self.assertIn('1 hồ sơ tự động chuyển', email.body)
        self.assertIn(self.applications[2].job.title, email.alternatives[0][0])

    def test_read_bell_is_not_emailed(self):
        delivery = self.remind()
        mark_all_employer_notifications_read(self.employer)

        self.assertEqual(send_recruiter_reminder_digests(now=delivery), 0)
        self.assertEqual(mail.outbox, [])

    def test_only_unread_jobs_are_listed(self):
        delivery = self.remind()
        EmployerNotification.objects.filter(
            recipient=self.employer, metadata__reminder='interview_result'
        ).update(read_at=timezone.now())

        send_recruiter_reminder_digests(now=delivery)

        [email] = mail.outbox
        self.assertIn(self.applications[2].job.title, email.body)
        self.assertNotIn(self.applications[0].job.title, email.body)

    def test_switched_off_preference_is_not_emailed(self):
        delivery = self.remind()
        update_employer_notification_preference(self.employer, {'recruiter_reminder_email': False})

        self.assertEqual(send_recruiter_reminder_digests(now=delivery), 0)
        self.assertEqual(mail.outbox, [])

    def test_handled_reminders_are_left_out(self):
        delivery = self.remind()
        Application.objects.update(status=Application.Status.ACCEPTED)

        self.assertEqual(send_recruiter_reminder_digests(now=delivery), 0)

    def test_email_is_in_the_recipient_language(self):
        self.employer.preferred_language = 'en'
        self.employer.save(update_fields=['preferred_language'])
        delivery = self.remind()

        send_recruiter_reminder_digests(now=delivery)

        [email] = mail.outbox
        self.assertIn('3 jobs', email.subject)

    def test_query_count_stays_flat(self):
        def queries(delivery):
            # Nhật ký/ngân sách email tốn query theo từng email và có test riêng (common, sitecontent).
            with use_delivery_hooks(DeliveryHooks()), CaptureQueriesContext(connection) as context:
                send_recruiter_reminder_digests(now=delivery)
            return len(context)

        delivery = self.remind()
        EmployerNotification.objects.exclude(metadata__reminder='auto_rejection').update(
            read_at=timezone.now()
        )
        one_job = queries(delivery)
        # Lượt sau: hai người nhận, mỗi người ba tin.
        EmployerNotification.objects.update(read_at=None)
        EmployerNotificationPreference.objects.update(reminder_digest_sent_at=None)
        _candidate, other, _application = create_status_application('digest-other')
        for notice in EmployerNotification.objects.filter(recipient=self.employer):
            notice.pk = None
            notice.public_id = ''
            notice.recipient = other
            notice.save()
        many = queries(delivery)

        self.assertEqual(len(mail.outbox), 3)
        self.assertEqual(many, one_job)
