from django.utils.translation import gettext as _
from rest_framework import serializers

from apps.accounts.services import is_account_accessible
from apps.matching.selectors import match_status

from ...models import Application, CandidateBlock
from ...services import available_status_decisions
from .interviews import next_interview_of


class ApplicationSerializer(serializers.ModelSerializer):
    """Read model of one application in the recruiter workspace."""

    job = serializers.CharField(source='job.public_id', read_only=True)
    cv = serializers.CharField(source='cv.public_id', read_only=True, default=None)
    job_title = serializers.CharField(source='job.title', read_only=True)
    job_effective_state = serializers.CharField(read_only=True, default=None, allow_null=True)
    candidate_public_id = serializers.CharField(source='candidate.public_id', read_only=True)
    candidate_name = serializers.CharField(source='candidate.full_name', read_only=True)
    candidate_email = serializers.EmailField(source='candidate.email', read_only=True)
    candidate_account_status = serializers.CharField(source='candidate.status', read_only=True)
    candidate_account_restricted = serializers.SerializerMethodField()
    cv_title = serializers.CharField(source='cv.title', read_only=True)
    # Campaign channel that brought the candidate; empty for organic applications.
    campaign_channel_label = serializers.CharField(
        source='campaign_channel.label', read_only=True, default=''
    )
    submitted_cv_version = serializers.CharField(
        source='submitted_cv_version.public_id', read_only=True
    )
    # Nộp bằng tệp tải lên: trình xem tải tệp song song với bản CV thay vì chờ nó.
    submitted_cv_has_file = serializers.SerializerMethodField()
    available_decisions = serializers.SerializerMethodField()
    candidate_blocked = serializers.BooleanField(read_only=True, default=False)
    in_talent_pool = serializers.BooleanField(read_only=True, default=False)
    mass_apply_signal = serializers.SerializerMethodField()
    submission_number = serializers.IntegerField(read_only=True, default=1)
    # Số hồ sơ hiện tại của ứng viên vào các tin của NTD này (gồm hồ sơ này).
    candidate_open_jobs = serializers.IntegerField(read_only=True, default=1)
    last_reminded_at = serializers.DateTimeField(read_only=True, default=None)
    # Mức phù hợp do AI chấm trên bản CV đã nộp. Cả ba rỗng khi tính năng tắt; điểm và
    # mức chỉ có khi `ai_match_status = ready`.
    ai_match_score = serializers.IntegerField(read_only=True, default=None, allow_null=True)
    ai_match_level = serializers.CharField(read_only=True, default=None, allow_null=True)
    ai_match_status = serializers.SerializerMethodField()
    next_interview = serializers.SerializerMethodField()
    # Nơi làm mong muốn ứng viên chọn khi nộp (đã prefetch ở danh sách).
    preferred_location_names = serializers.SerializerMethodField()

    class Meta:
        model = Application
        fields = [
            'public_id',
            'job',
            'job_title',
            'job_effective_state',
            'candidate_public_id',
            'candidate_name',
            'candidate_email',
            'candidate_account_status',
            'candidate_account_restricted',
            'cv',
            'cv_title',
            'submitted_cv_version',
            'submitted_cv_has_file',
            'submitted_cv_title',
            'submitted_cv_source',
            'cover_letter',
            'contact_phone',
            'preferred_location_names',
            'campaign_channel_label',
            'acquisition_channel',
            'status',
            'available_decisions',
            'candidate_blocked',
            'in_talent_pool',
            'mass_apply_signal',
            'employer_note',
            'applied_at',
            'submission_number',
            'candidate_open_jobs',
            'last_reminded_at',
            'ai_match_score',
            'ai_match_level',
            'ai_match_status',
            'next_interview',
            'viewed_at',
            'shortlisted_at',
            'interviewed_at',
            'rejected_at',
            'accepted_at',
            'updated_at',
        ]
        read_only_fields = fields

    def get_ai_match_status(self, obj) -> str | None:
        return match_status(
            enabled=getattr(obj, 'ai_match_enabled', False),
            consented=obj.allow_ai_analysis,
            score=getattr(obj, 'ai_match_score', None),
            state=getattr(obj, 'ai_match_state', None),
        )

    def get_submitted_cv_has_file(self, obj) -> bool:
        version = obj.submitted_cv_version
        return bool(version and version.source_file_key)

    def get_next_interview(self, obj) -> dict | None:
        return next_interview_of(obj)

    def get_preferred_location_names(self, obj) -> list[str]:
        return [location.name for location in obj.preferred_locations.all()]

    def get_candidate_account_restricted(self, obj) -> bool:
        return not is_account_accessible(obj.candidate)

    def get_available_decisions(self, obj) -> list[str]:
        return available_status_decisions(obj)

    def get_mass_apply_signal(self, obj) -> dict | None:
        """Suggest blocking a candidate who sprays applications across jobs."""
        jobs = getattr(obj, 'recent_jobs_applied', 0) or 0
        if jobs < CandidateBlock.MASS_APPLY_MIN_JOBS or getattr(obj, 'candidate_blocked', False):
            return None
        return {'jobs': jobs, 'window_days': CandidateBlock.MASS_APPLY_WINDOW_DAYS}


class PreviousSubmissionSerializer(serializers.ModelSerializer):
    """An earlier, replaced submission: what it was and how it ended, read-only."""

    status_label = serializers.CharField(source='get_status_display', read_only=True)
    # A resubmission restarts at "Mới"; this keeps how far the earlier one got.
    furthest_stage = serializers.SerializerMethodField()

    FURTHEST_STAGE_FIELDS = (
        ('accepted', 'accepted_at'),
        ('interviewed', 'interviewed_at'),
        ('shortlisted', 'shortlisted_at'),
        ('viewed', 'viewed_at'),
    )

    class Meta:
        model = Application
        fields = [
            'public_id',
            'applied_at',
            'status',
            'status_label',
            'furthest_stage',
            'submitted_cv_title',
            'withdrawn_at',
            'rejected_at',
        ]
        read_only_fields = fields

    def get_furthest_stage(self, obj) -> str:
        return next(
            (stage for stage, field in self.FURTHEST_STAGE_FIELDS if getattr(obj, field)),
            'submitted',
        )


class ApplicationAssessmentSerializer(serializers.Serializer):
    employer_note = serializers.CharField(allow_blank=True, max_length=5000)


class ApplicationStatusDecisionSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Application.DECISION_STATUSES)


class ApplicationBulkStatusSerializer(serializers.Serializer):
    public_ids = serializers.ListField(
        child=serializers.CharField(max_length=50), allow_empty=False, max_length=100
    )
    status = serializers.ChoiceField(choices=Application.DECISION_STATUSES)


class ApplicationBulkStatusResultSerializer(serializers.Serializer):
    changed = serializers.IntegerField()
    skipped = serializers.IntegerField()


class ApplicationStatusCountsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    unanswered = serializers.IntegerField()
    by_status = serializers.DictField(child=serializers.IntegerField())


class ApplicationBulkDeleteSerializer(serializers.Serializer):
    """Either the chosen applications, or every closed one under the list filters."""

    public_ids = serializers.ListField(
        child=serializers.CharField(max_length=50), required=False, max_length=200
    )
    all_closed = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        if bool(attrs.get('public_ids')) == attrs['all_closed']:
            raise serializers.ValidationError(_('Hãy chọn hồ sơ, hoặc chọn xóa mọi hồ sơ đã đóng.'))
        return attrs


class ApplicationBulkDeleteResultSerializer(serializers.Serializer):
    deleted = serializers.IntegerField()
    skipped = serializers.IntegerField()


class ApplicationDecisionResultSerializer(serializers.Serializer):
    application = ApplicationSerializer()
    candidate_notice_at = serializers.DateTimeField(allow_null=True)
