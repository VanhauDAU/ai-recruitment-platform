# Dữ liệu (ADR-0043):
# - đồng nghiệp chỉ chấm một vòng (evaluators) thành link chấm cá nhân của vòng đó;
# - sao "Đánh giá nội bộ" (employer_rating) thành phiếu Sàng lọc của người đăng tin.
# Ghi chú riêng (employer_note) giữ nguyên.

import secrets
import string
import uuid
from datetime import timedelta
from hashlib import sha256

from django.db import migrations
from django.utils import timezone
from django.utils.crypto import salted_hmac

B62 = string.digits + string.ascii_letters
RECOMMENDATION_BY_RATING = {5: 'strong_yes', 4: 'yes', 3: 'no', 2: 'no', 1: 'strong_no'}


def _token(nonce):
    # Giống applications.services.reviews._derived_token (mã ngắn 12 ký tự).
    number = int.from_bytes(
        salted_hmac('applications.review-link', nonce, algorithm='sha256').digest(), 'big'
    )
    chars = []
    for _ in range(12):
        number, rest = divmod(number, 62)
        chars.append(B62[rest])
    return ''.join(chars)


def _public_id():
    return f'arl_{uuid.uuid4().hex[:12]}'


def forwards(apps, schema_editor):
    Interview = apps.get_model('messaging', 'InterviewAppointment')
    Link = apps.get_model('applications', 'ApplicationReviewLink')
    Review = apps.get_model('applications', 'ApplicationReview')
    Application = apps.get_model('applications', 'Application')
    now = timezone.now()
    through = Interview.evaluators.through
    # Bảng nối tự sinh: cột là interviewappointment / user.
    for row in through.objects.select_related('interviewappointment', 'user'):
        interview, user = row.interviewappointment, row.user
        if Link.objects.filter(interview=interview, recipient=user).exists():
            continue
        ends_at = interview.ended_at or interview.starts_at + timedelta(
            minutes=interview.duration_minutes
        )
        nonce = secrets.token_urlsafe(24)
        Link.objects.create(
            public_id=_public_id(),
            application_id=interview.application_id,
            interview=interview,
            recipient=user,
            reviewer_name=(user.full_name or user.email)[:120],
            email=user.email or '',
            token_hash=sha256(_token(nonce).encode()).hexdigest(),
            token_nonce=nonce,
            expires_at=max(ends_at + timedelta(days=7), now + timedelta(days=1)),
        )
    rated = Application.objects.filter(employer_rating__isnull=False).select_related('job')
    for application in rated.iterator():
        author_id = application.job.posted_by_id
        if author_id is None:
            continue
        Review.objects.get_or_create(
            application=application,
            author_id=author_id,
            source='member',
            interview=None,
            defaults={
                'recommendation': RECOMMENDATION_BY_RATING.get(application.employer_rating, 'no'),
                'rating': application.employer_rating,
            },
        )


class Migration(migrations.Migration):
    dependencies = [
        ('applications', '0012_review_link_recipient'),
        ('messaging', '0009_interview_end_and_reviews'),
    ]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
