from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy

from common.db.public_id import generate_public_id


class Application(models.Model):
    """A candidate's application to a job (DB doc section 2.15).

    A candidate has at most one *current* application per job, the one the
    recruiter works on; earlier submissions stay as read-only history
    (``is_current=False``) with their own immutable CV snapshot. A new
    submission is only allowed once the current one was rejected or withdrawn.
    """

    class Status(models.TextChoices):
        SUBMITTED = 'submitted', gettext_lazy('Mới')
        VIEWED = 'viewed', gettext_lazy('Đã xem')
        SHORTLISTED = 'shortlisted', gettext_lazy('Phù hợp')
        INTERVIEWED = 'interviewed', gettext_lazy('Phỏng vấn')
        REJECTED = 'rejected', gettext_lazy('Không phù hợp')
        ACCEPTED = 'accepted', gettext_lazy('Trúng tuyển')
        WITHDRAWN = 'withdrawn', gettext_lazy('Đã rút')

    # Statuses the recruiter has not answered yet. One definition shared by the
    # `scope=unanswered` filter, automatic rejection and every aggregate that
    # reports this number.
    UNANSWERED_STATUSES = (Status.SUBMITTED, Status.VIEWED)
    # `submitted` and `viewed` are facts recorded by the system; a recruiter
    # can only answer with one of these decisions.
    DECISION_STATUSES = (
        Status.SHORTLISTED,
        Status.INTERVIEWED,
        Status.ACCEPTED,
        Status.REJECTED,
    )
    TERMINAL_STATUSES = (Status.ACCEPTED, Status.REJECTED, Status.WITHDRAWN)
    # The candidate may submit again only after one of these outcomes.
    REAPPLY_ALLOWED_STATUSES = (Status.REJECTED, Status.WITHDRAWN)

    public_id = models.CharField(max_length=50, unique=True, editable=False)
    candidate = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='applications',
        db_index=False,
    )
    job = models.ForeignKey('jobs.Job', on_delete=models.CASCADE, related_name='applications')
    cv = models.ForeignKey(
        'cvs.UserCv',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='applications',
    )
    # `cv` is a library pointer only. It becomes NULL when a candidate
    # permanently deletes that CV; recruiter reads always use the immutable
    # submitted snapshot below.
    submitted_cv_version = models.ForeignKey(
        'cvs.CvVersion',
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='submitted_applications',
    )
    # The recruiter permanently deleted this application: their copy of the CV and
    # what they held about it are gone, the row remains as the candidate's history.
    recruiter_deleted_at = models.DateTimeField(null=True, blank=True)
    submitted_cv_title = models.CharField(max_length=255, default='')
    submitted_cv_source = models.CharField(max_length=30, default='builder')
    cover_letter = models.TextField(blank=True)
    preferred_locations = models.ManyToManyField(
        'locations.Location',
        blank=True,
        related_name='applications',
    )
    contact_name = models.CharField(max_length=255, blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=20, blank=True)
    allow_ai_analysis = models.BooleanField(default=False)
    data_processing_consent = models.BooleanField(default=False)
    # Campaign channel whose tracked link brought the candidate (last click within
    # 30 days); the kind is copied so reports stay right if the channel is deleted.
    campaign_channel = models.ForeignKey(
        'campaigns.CampaignChannel',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='applications',
    )
    acquisition_channel = models.CharField(max_length=20, blank=True)
    status = models.CharField(max_length=50, choices=Status.choices, default=Status.SUBMITTED)
    employer_note = models.TextField(blank=True)
    employer_rating = models.PositiveSmallIntegerField(null=True, blank=True)
    applied_at = models.DateTimeField(auto_now_add=True)
    viewed_at = models.DateTimeField(null=True, blank=True)
    shortlisted_at = models.DateTimeField(null=True, blank=True)
    interviewed_at = models.DateTimeField(null=True, blank=True)
    rejected_at = models.DateTimeField(null=True, blank=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    withdrawn_at = models.DateTimeField(null=True, blank=True)
    is_current = models.BooleanField(default=True)
    status_updated_at = models.DateTimeField(default=timezone.now)
    auto_rejection_reminder_sent_at = models.DateTimeField(null=True, blank=True)
    # The automatic rejection is due at ``applied_at`` + the job's delay, or at
    # this moment when later: an undo near the deadline leaves time to answer.
    auto_reject_due_floor = models.DateTimeField(null=True, blank=True)
    auto_rejected_at = models.DateTimeField(null=True, blank=True)
    auto_rejection_email_sent_at = models.DateTimeField(null=True, blank=True)
    # Lúc buổi phỏng vấn đã nhận (ProCV Connect) kết thúc; mốc nhắc NTD ra kết quả. Không có
    # lịch hẹn thì mốc là ``interviewed_at``.
    interview_ended_at = models.DateTimeField(null=True, blank=True)
    decision_reminder_sent_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    status__in=[
                        'submitted',
                        'viewed',
                        'shortlisted',
                        'interviewed',
                        'rejected',
                        'accepted',
                        'withdrawn',
                    ]
                ),
                name='chk_applications_status',
            ),
            # Only a deleted application has no submitted CV.
            models.CheckConstraint(
                condition=models.Q(submitted_cv_version__isnull=False)
                | models.Q(recruiter_deleted_at__isnull=False),
                name='chk_app_snapshot_unless_deleted',
            ),
            models.UniqueConstraint(
                fields=['candidate', 'job'],
                condition=models.Q(is_current=True),
                name='uniq_app_current_per_candidate_job',
            ),
        ]
        indexes = [
            models.Index(
                fields=['candidate', 'job', 'applied_at'],
                name='idx_app_candidate_job_date',
            ),
            models.Index(
                fields=['status', 'status_updated_at'],
                name='app_auto_status_due_idx',
            ),
        ]

    def __str__(self):
        return f'{self.candidate.email} -> {self.job.title}'

    def save(self, *args, **kwargs):
        if not self.public_id:
            self.public_id = generate_public_id('app')
        super().save(*args, **kwargs)

    @property
    def auto_reject_due_at(self):
        """When this application is rejected automatically if still unanswered."""
        due = self.applied_at + timedelta(days=self.job.auto_reject_after_days)
        floor = self.auto_reject_due_floor
        return max(due, floor) if floor else due

    def candidate_visible_status(self, published_history=None):
        """The status the candidate has been told, not the live one.

        A decision stays private while its notice waits (undo window, grace of
        an automatic rejection); every candidate-facing rule reads this, so the
        actions offered never reveal it early. ``published_history`` may be a
        prefetched ``status_history.published()`` list.
        """
        rows = (
            list(published_history)
            if published_history is not None
            else list(
                self.status_history.model.objects.filter(application=self)
                .published()
                .order_by('created_at', 'id')
            )
        )
        if rows:
            return rows[-1].to_status
        # Nothing announced yet: the status before the first, still private, change.
        # Query the model, not the related manager: a prefetch would narrow it
        # to the published rows again.
        history = self.status_history.model.objects.filter(
            application=self, reverted_at__isnull=True
        )
        first = history.order_by('created_at', 'id').first()
        return (first.from_status or self.Status.SUBMITTED) if first else self.status

    @property
    def decision_anchor(self):
        """Mốc tính "chờ kết quả phỏng vấn": buổi hẹn kết thúc, không có thì lúc mời phỏng vấn."""
        return self.interview_ended_at or self.interviewed_at


# Vòng phỏng vấn còn hiệu lực: người phỏng vấn và người được mời chấm đọc được CV của hồ sơ.
CV_READER_ROUND_STATUSES = ('proposed', 'accepted', 'reschedule_requested')


def cv_reader_scope(user):
    """Điều kiện hồ sơ ``user`` được đọc CV: người đăng tin, hoặc người phỏng vấn / người được
    mời chấm của một vòng còn hiệu lực (ADR-0042). Dùng chung cho API CV và ảnh trong CV."""
    member = models.Q(interviews__interviewers=user) | models.Q(interviews__evaluators=user)
    return models.Q(job__posted_by=user) | (
        models.Q(interviews__status__in=CV_READER_ROUND_STATUSES) & member
    )
