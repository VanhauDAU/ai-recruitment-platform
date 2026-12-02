"""Lịch hẹn phỏng vấn NTD đề xuất trong ProCV Connect, gắn hồ sơ ứng tuyển."""

from django.conf import settings
from django.db import models

from apps.accounts.models import User
from apps.employers.models import RecruiterProfile
from common.db.public_id import generate_public_id


class InterviewAppointment(models.Model):
    class Mode(models.TextChoices):
        ONSITE = 'onsite', 'Onsite'
        ONLINE = 'online', 'Online'
        PHONE = 'phone', 'Phone'

    class Status(models.TextChoices):
        PROPOSED = 'proposed', 'Proposed'
        ACCEPTED = 'accepted', 'Accepted'
        DECLINED = 'declined', 'Declined'
        RESCHEDULE_REQUESTED = 'reschedule_requested', 'Reschedule requested'
        CANCELLED = 'cancelled', 'Cancelled'
        SUPERSEDED = 'superseded', 'Superseded'

    # Lịch còn "mở": NTD đề xuất lại thì lịch cũ ở các trạng thái này bị thay.
    OPEN_STATUSES = (Status.PROPOSED, Status.RESCHEDULE_REQUESTED)

    public_id = models.CharField(max_length=50, unique=True, editable=False)
    conversation = models.ForeignKey(
        'messaging.Conversation', on_delete=models.CASCADE, related_name='interviews'
    )
    application = models.ForeignKey(
        'applications.Application', on_delete=models.CASCADE, related_name='interviews'
    )
    proposed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+'
    )
    # Tên vòng do NTD đặt ("Phỏng vấn kỹ thuật"); trống thì giao diện ghi "Vòng N".
    round_name = models.CharField(max_length=100, blank=True)
    # Đồng nghiệp cùng công ty cùng phỏng vấn (không gồm người đề xuất): thấy buổi này
    # trên lịch của mình và nhận nhắc giờ, nhưng không mở được hồ sơ hay hội thoại.
    interviewers = models.ManyToManyField(
        settings.AUTH_USER_MODEL, blank=True, related_name='interviews_joined'
    )
    starts_at = models.DateTimeField()
    duration_minutes = models.PositiveSmallIntegerField(default=60)
    mode = models.CharField(max_length=20, choices=Mode.choices)
    location = models.CharField(max_length=255, blank=True)
    meeting_url = models.URLField(max_length=500, blank=True)
    note = models.TextField(blank=True)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.PROPOSED)
    candidate_note = models.TextField(blank=True)
    responded_at = models.DateTimeField(null=True, blank=True)
    reminded_24h_at = models.DateTimeField(null=True, blank=True)
    reminded_1h_at = models.DateTimeField(null=True, blank=True)
    # SEQUENCE của tệp .ics: tăng khi đổi địa điểm/link hoặc hủy để lịch cá nhân cập nhật.
    ics_sequence = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['status', 'starts_at'], name='interview_status_start_idx'),
            models.Index(fields=['starts_at'], name='interview_start_idx'),
        ]

    def __str__(self):
        return self.public_id

    def save(self, *args, **kwargs):
        if not self.public_id:
            self.public_id = generate_public_id('itv')
        super().save(*args, **kwargs)


def recruiter_company_role(user):
    """``(company_id, is_owner)`` của NTD; ``(None, False)`` khi chưa gắn công ty."""
    profile = (
        RecruiterProfile.objects.filter(user=user).values('company_id', 'company_role').first()
    )
    if not profile or not profile['company_id']:
        return None, False
    return profile['company_id'], profile['company_role'] == RecruiterProfile.CompanyRole.OWNER


def company_colleagues(user):
    """NTD đang hoạt động cùng công ty với ``user`` (không gồm chính họ): người phỏng vấn."""
    company_id, _ = recruiter_company_role(user)
    if company_id is None:
        return User.objects.none()
    return User.objects.filter(
        recruiter_profile__company_id=company_id,
        is_active=True,
        is_deleted=False,
        status=User.Status.ACTIVE,
    ).exclude(pk=user.pk)
