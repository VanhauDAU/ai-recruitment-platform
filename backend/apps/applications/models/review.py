from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils.translation import gettext_lazy

from common.db.public_id import generate_public_id


class ApplicationReviewLink(models.Model):
    """A personal, revocable bearer link for someone who scores an application without
    attending the interview: a colleague (``recipient``) or an outsider (name, email).

    Only the SHA-256 of the token is stored. The token is derived as HMAC(SECRET_KEY,
    nonce) (12 base62 characters; older links 43), so a reminder can carry the same
    link again while the database alone still cannot reveal it (ADR-0043).

    A link bound to an interview round scores that round; otherwise the application.
    """

    public_id = models.CharField(max_length=50, unique=True, editable=False)
    application = models.ForeignKey(
        'applications.Application',
        on_delete=models.CASCADE,
        related_name='review_links',
        db_index=False,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+'
    )
    interview = models.ForeignKey(
        'messaging.InterviewAppointment',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='review_links',
    )
    # Đồng nghiệp cùng công ty nhận link (thông báo trong ProCV + email); trống: người ngoài.
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='application_review_links',
    )
    reviewer_name = models.CharField(max_length=120)
    # Optional: the system emails the link (and one reminder) when present.
    email = models.EmailField(blank=True)
    message = models.TextField(blank=True)
    token_hash = models.CharField(max_length=64, unique=True, editable=False)
    token_nonce = models.CharField(max_length=64, blank=True, editable=False)
    emailed_at = models.DateTimeField(null=True, blank=True)
    reminded_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField()
    revoked_at = models.DateTimeField(null=True, blank=True)
    last_opened_at = models.DateTimeField(null=True, blank=True)
    open_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=['application', '-created_at'], name='app_review_link_app_idx'),
        ]

    def __str__(self):
        return self.public_id

    def save(self, *args, **kwargs):
        if not self.public_id:
            self.public_id = generate_public_id('arl')
        super().save(*args, **kwargs)


class ApplicationReview(models.Model):
    """One scorecard: through a personal link (editable until expiry), by a member in the
    app (the recruiter for screening, the organizer and interviewers for a round), or
    entered by the recruiter on someone's behalf."""

    class Source(models.TextChoices):
        LINK = 'link', gettext_lazy('Link đánh giá')
        MEMBER = 'member', gettext_lazy('Thành viên')
        PROXY = 'proxy', gettext_lazy('HR nhập thay')

    class Recommendation(models.TextChoices):
        STRONG_YES = 'strong_yes', gettext_lazy('Rất nên tuyển')
        YES = 'yes', gettext_lazy('Nên tuyển')
        NO = 'no', gettext_lazy('Chưa nên tuyển')
        STRONG_NO = 'strong_no', gettext_lazy('Không nên tuyển')

    source = models.CharField(max_length=10, choices=Source.choices, default=Source.LINK)
    link = models.OneToOneField(
        ApplicationReviewLink,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='review',
    )
    application = models.ForeignKey(
        'applications.Application', on_delete=models.CASCADE, related_name='reviews'
    )
    interview = models.ForeignKey(
        'messaging.InterviewAppointment',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='reviews',
    )
    # MEMBER: the company member who scored. PROXY: the recruiter who typed it in.
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True, related_name='+'
    )
    # PROXY only: who actually gave the feedback (link reviews use the link's name).
    reviewer_name = models.CharField(max_length=120, blank=True)
    recommendation = models.CharField(max_length=20, choices=Recommendation.choices)
    rating = models.PositiveSmallIntegerField(null=True, blank=True)
    strengths = models.TextField(blank=True)
    concerns = models.TextField(blank=True)
    submitted_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(rating__isnull=True) | Q(rating__gte=1, rating__lte=5),
                name='chk_application_review_rating',
            ),
            models.CheckConstraint(
                condition=(
                    Q(source='link', link__isnull=False, author__isnull=True)
                    | Q(source='member', link__isnull=True, author__isnull=False)
                    | (
                        Q(source='proxy', link__isnull=True, author__isnull=False)
                        & ~Q(reviewer_name='')
                    )
                ),
                name='chk_application_review_source',
            ),
            # One scorecard per member per round.
            models.UniqueConstraint(
                fields=['interview', 'author'],
                condition=Q(source='member'),
                name='uniq_interview_member_review',
            ),
            # One screening scorecard per recruiter per application.
            models.UniqueConstraint(
                fields=['application', 'author'],
                condition=Q(source='member', interview__isnull=True),
                name='uniq_screening_member_review',
            ),
        ]

    def __str__(self):
        return f'{self.application_id}: {self.recommendation}'

    @property
    def display_reviewer_name(self):
        if self.source == self.Source.LINK:
            return self.link.reviewer_name
        if self.source == self.Source.PROXY:
            return self.reviewer_name
        return self.author.full_name or self.author.email
