from django.utils.translation import gettext_lazy as _
from rest_framework import serializers

from ...services import INTERVIEW_REPORT_LIMIT


class InterviewReportExportSerializer(serializers.Serializer):
    public_ids = serializers.ListField(
        child=serializers.CharField(max_length=50),
        required=False,
        allow_empty=True,
        max_length=INTERVIEW_REPORT_LIMIT,
        default=list,
    )
    job = serializers.CharField(required=False, allow_blank=True, default='')
    campaign = serializers.CharField(required=False, allow_blank=True, default='')
    status = serializers.CharField(required=False, allow_blank=True, default='')
    scope = serializers.CharField(required=False, allow_blank=True, default='')
    q = serializers.CharField(required=False, allow_blank=True, default='')
    candidate = serializers.CharField(required=False, allow_blank=True, default='')
    interview = serializers.CharField(required=False, allow_blank=True, default='')
    min_score = serializers.CharField(required=False, allow_blank=True, default='')
    date_from = serializers.DateField(required=False, allow_null=True, default=None)
    date_to = serializers.DateField(required=False, allow_null=True, default=None)
    date_field = serializers.ChoiceField(
        choices=('interview', 'applied'), required=False, default='interview'
    )
    ordering = serializers.CharField(required=False, allow_blank=True, default='newest')
    only_with_activity = serializers.BooleanField(required=False, default=False)
    include_cancelled_rounds = serializers.BooleanField(required=False, default=True)
    include_private_notes = serializers.BooleanField(required=False, default=True)

    def validate(self, attrs):
        date_from = attrs.get('date_from')
        date_to = attrs.get('date_to')
        if date_from and date_to and date_from > date_to:
            raise serializers.ValidationError(
                {'date_to': _('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.')}
            )
        return attrs


class InterviewReportPreviewSerializer(serializers.Serializer):
    applications_count = serializers.IntegerField()
    total_matched = serializers.IntegerField()
    interviews_count = serializers.IntegerField()
    reviews_count = serializers.IntegerField()
    truncated = serializers.BooleanField()
    limit = serializers.IntegerField()
