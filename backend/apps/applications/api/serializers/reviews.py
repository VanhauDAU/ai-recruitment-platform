from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework import serializers

from apps.cvs.services import asset_map
from apps.matching.selectors import reviewer_cv_profile

from ...models import ApplicationReview, ApplicationReviewLink
from ...services import link_review_open


class ReviewLinkCreateSerializer(serializers.Serializer):
    """Một link mời đánh giá: cho cả hồ sơ, hoặc cho một vòng (`interview`, hạn theo buổi)."""

    reviewer_name = serializers.CharField(max_length=120)
    email = serializers.EmailField(required=False, allow_blank=True)
    message = serializers.CharField(max_length=1000, required=False, allow_blank=True)
    expires_in_days = serializers.ChoiceField(choices=[3, 7, 14, 30], default=7)
    interview = serializers.CharField(max_length=50, required=False, allow_blank=True)


class ReviewLinkSerializer(serializers.ModelSerializer):
    status = serializers.SerializerMethodField()
    has_review = serializers.SerializerMethodField()
    interview = serializers.CharField(
        source='interview.public_id', read_only=True, allow_null=True, default=None
    )
    round_name = serializers.CharField(
        source='interview.round_name', read_only=True, allow_null=True, default=None
    )

    class Meta:
        model = ApplicationReviewLink
        fields = [
            'public_id',
            'interview',
            'round_name',
            'reviewer_name',
            'email',
            'emailed_at',
            'reminded_at',
            'message',
            'status',
            'has_review',
            'expires_at',
            'revoked_at',
            'last_opened_at',
            'open_count',
            'created_at',
        ]
        read_only_fields = fields

    def get_status(self, obj) -> str:
        if obj.revoked_at:
            return 'revoked'
        return 'expired' if obj.expires_at <= timezone.now() else 'active'

    def get_has_review(self, obj) -> bool:
        return hasattr(obj, 'review')


class ApplicationReviewSerializer(serializers.ModelSerializer):
    reviewer_name = serializers.CharField(source='display_reviewer_name', read_only=True)
    recommendation_label = serializers.CharField(
        source='get_recommendation_display', read_only=True
    )
    interview = serializers.CharField(
        source='interview.public_id', read_only=True, allow_null=True, default=None
    )
    round_name = serializers.CharField(
        source='interview.round_name', read_only=True, allow_null=True, default=None
    )

    class Meta:
        model = ApplicationReview
        fields = [
            'id',
            'source',
            'interview',
            'round_name',
            'reviewer_name',
            'recommendation',
            'recommendation_label',
            'rating',
            'strengths',
            'concerns',
            'submitted_at',
            'updated_at',
        ]
        read_only_fields = fields


class ReviewSubmitSerializer(serializers.Serializer):
    recommendation = serializers.ChoiceField(choices=ApplicationReview.Recommendation.choices)
    rating = serializers.IntegerField(min_value=1, max_value=5, required=False, allow_null=True)
    strengths = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    concerns = serializers.CharField(max_length=2000, required=False, allow_blank=True)


def review_summary(reviews):
    """Counts per recommendation and the average rating (rows already loaded)."""
    reviews = list(reviews)
    ratings = [review.rating for review in reviews if review.rating]
    return {
        'total': len(reviews),
        'average_rating': round(sum(ratings) / len(ratings), 1) if ratings else None,
        'by_recommendation': {
            value: sum(review.recommendation == value for review in reviews)
            for value in ApplicationReview.Recommendation.values
        },
    }


def reviewer_payload(link, request):
    """What the invited reviewer sees: job context and the submitted CV as the recruiter
    reads it (built CV, or `has_source_file` for the uploaded file), plus its extracted
    profile when the candidate agreed to AI analysis."""
    application = link.application
    version = application.submitted_cv_version
    content = version.content_json or {}
    review = getattr(link, 'review', None)
    interview = link.interview
    has_source_file = bool(version.source_file_key)
    return {
        # Link chấm một vòng: tên vòng, giờ; trước khi buổi kết thúc chỉ đọc CV.
        'interview': {
            'round_name': interview.round_name,
            'starts_at': interview.starts_at,
            'ends_at': interview.ends_at,
            'ended': timezone.now() >= interview.ends_at,
            'accepted': interview.status == 'accepted',
            'can_review': link_review_open(link),
        }
        if interview is not None
        else None,
        'reviewer_name': link.reviewer_name,
        'message': link.message,
        'expires_at': link.expires_at,
        'job_title': application.job.title,
        'company_name': application.job.company.company_name,
        'candidate_name': (
            content.get('personal_info', {}).get('full_name')
            or application.candidate.full_name
            or _('Ứng viên')
        ),
        'submitted_cv_title': application.submitted_cv_title,
        'has_source_file': has_source_file,
        'profile': reviewer_cv_profile(application),
        'cv': None
        if has_source_file
        else {
            'schema_version': version.schema_version,
            'content_json': content,
            'layout_json': version.layout_json,
            'style_json': version.style_json,
            'template_renderer_key': (
                version.template_version.renderer_key if version.template_version_id else ''
            ),
            'assets': asset_map(
                content_json=content,
                style_json=version.style_json,
                request=request,
                version=version,
                signed=True,
            ),
        },
        'review': ApplicationReviewSerializer(review).data if review else None,
    }
