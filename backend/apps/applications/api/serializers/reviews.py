from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework import serializers

from apps.cvs.services import asset_map
from apps.matching.selectors import application_match_detail, reviewer_cv_profile
from common.email.address import clean_recipient_email

from ...models import ApplicationReview, ApplicationReviewLink
from ...services import MAX_OUTSIDERS_PER_INVITE, link_review_open, link_url


def _reviewer_email(value):
    if not (value or '').strip():
        return ''
    try:
        return clean_recipient_email(value)
    except DjangoValidationError as error:
        raise serializers.ValidationError(error.messages) from error


class OutsideReviewerSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    email = serializers.CharField(max_length=254, required=False, allow_blank=True, default='')

    def validate_email(self, value):
        return _reviewer_email(value)


class ReviewLinkCreateSerializer(serializers.Serializer):
    """Mời chấm hồ sơ (sàng lọc) hoặc một vòng (``interview``, hạn theo buổi) qua link:
    ``outsiders`` là ``[{name, email}]`` (email tùy chọn), đồng nghiệp hay người ngoài như
    nhau. ``reviewer_name`` + ``email`` là cách viết gọn cho một người."""

    outsiders = OutsideReviewerSerializer(many=True, required=False, default=list)
    reviewer_name = serializers.CharField(
        max_length=120, required=False, allow_blank=True, default=''
    )
    email = serializers.CharField(max_length=254, required=False, allow_blank=True, default='')
    message = serializers.CharField(max_length=1000, required=False, allow_blank=True, default='')
    expires_in_days = serializers.ChoiceField(choices=[3, 7, 14, 30], default=7)
    interview = serializers.CharField(max_length=50, required=False, allow_blank=True)
    # Tắt: chỉ lưu người chấm và link (xuất trong file lịch), không gửi email mời.
    notify = serializers.BooleanField(required=False, default=True)

    def validate(self, attrs):
        name = attrs.pop('reviewer_name').strip()
        email = _reviewer_email(attrs.pop('email'))
        if email and not name:
            raise serializers.ValidationError({'reviewer_name': _('Hãy nhập tên người nhận.')})
        outsiders = [{'name': name, 'email': email}] if name else []
        outsiders += [
            {'name': item['name'].strip(), 'email': item['email'].strip().lower()}
            for item in attrs['outsiders']
        ]
        if len(outsiders) > MAX_OUTSIDERS_PER_INVITE:
            raise serializers.ValidationError(
                {
                    'outsiders': _('Mỗi lần mời tối đa %(count)s người.')
                    % {'count': MAX_OUTSIDERS_PER_INVITE}
                }
            )
        emails = [item['email'].lower() for item in outsiders if item['email']]
        if len(emails) != len(set(emails)):
            raise serializers.ValidationError({'outsiders': _('Mỗi email chỉ mời một lần.')})
        if not outsiders:
            raise serializers.ValidationError({'outsiders': _('Hãy chọn người nhận.')})
        attrs['outsiders'] = outsiders
        return attrs


class ReviewLinkSerializer(serializers.ModelSerializer):
    """Link chấm cho người phụ trách: kèm link ngắn để sao chép lại hoặc xuất Excel."""

    status = serializers.SerializerMethodField()
    has_review = serializers.SerializerMethodField()
    url = serializers.SerializerMethodField()
    interview = serializers.CharField(
        source='interview.public_id', read_only=True, allow_null=True, default=None
    )
    round_name = serializers.CharField(
        source='interview.round_name', read_only=True, allow_null=True, default=None
    )
    email_pending = serializers.SerializerMethodField()

    class Meta:
        model = ApplicationReviewLink
        fields = [
            'public_id',
            'interview',
            'round_name',
            'url',
            'reviewer_name',
            'email',
            'emailed_at',
            'email_pending',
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

    def get_email_pending(self, obj) -> bool:
        """Email mời chờ ứng viên chốt giờ của vòng rồi mới gửi."""
        return bool(obj.pending_email)

    def get_url(self, obj) -> str | None:
        if obj.revoked_at or not obj.token_nonce:
            return None
        return link_url(obj)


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


class ProxyReviewSerializer(ReviewSubmitSerializer):
    """HR nhập thay: thêm tên người đã nhận xét."""

    reviewer_name = serializers.CharField(max_length=120)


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


def _job_brief(job):
    """Tin ứng viên đã nộp, đủ để người chấm đối chiếu yêu cầu (không có liên hệ nội bộ)."""
    return {
        'title': job.title,
        'code': job.code,
        'description': job.description,
        'requirements': job.requirements,
        'benefits': job.benefits,
        'work_types': job.work_types or ([job.work_type] if job.work_type else []),
        'employment_type': job.employment_type,
        'position_level': job.position_level,
        'experience_years': job.experience_years,
        'education_level': job.education_level,
        'number_of_vacancies': job.number_of_vacancies,
        'salary_type': job.salary_type,
        'salary_min': job.salary_min,
        'salary_max': job.salary_max,
        'currency': job.currency,
        'income_display_type': job.income_display_type,
        'deadline': job.deadline,
        'locations': [
            ', '.join(filter(None, [place.address_detail, place.location.name]))
            for place in job.job_locations.select_related('location').order_by('sort_order')
        ],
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
        'interview': {
            'round_name': interview.round_name,
            'starts_at': interview.starts_at,
            'ends_at': interview.ends_at,
            'started': timezone.now() >= interview.starts_at,
            'accepted': interview.status == 'accepted',
            'mode': interview.mode,
            'location': interview.location,
            'meeting_url': interview.meeting_url,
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
        'match': application_match_detail(application),
        'job': _job_brief(application.job),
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
