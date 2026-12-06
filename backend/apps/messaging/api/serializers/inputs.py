"""Kiểm tra đầu vào của ProCV Connect; dữ liệu trả về dựng ở ``services.presenters``."""

from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy
from rest_framework import serializers

from common.email.address import clean_recipient_email

from ...domain import (
    INTERVIEW_ACTIONS,
    LABEL_COLORS,
    MAX_BATCH_INTERVIEWS,
    MAX_BODY_CHARS,
    MAX_CALENDAR_RANGE_DAYS,
    MAX_LABEL_NAME_CHARS,
    MAX_LABELS_PER_USER,
    MEDIA_TABS,
    REACTION_EMOJIS,
)
from ...models import InterviewAppointment, Message


class ConversationQuerySerializer(serializers.Serializer):
    q = serializers.CharField(required=False, allow_blank=True, max_length=100)
    unread = serializers.BooleanField(required=False, default=False)
    label = serializers.CharField(required=False, allow_blank=True, max_length=50)
    page = serializers.IntegerField(required=False, min_value=1)


class LabelSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=MAX_LABEL_NAME_CHARS)
    color = serializers.ChoiceField(choices=LABEL_COLORS, default='gray')


class ConversationLabelsSerializer(serializers.Serializer):
    labels = serializers.ListField(
        child=serializers.CharField(max_length=50), max_length=MAX_LABELS_PER_USER
    )


class StartCandidateConversationSerializer(serializers.Serializer):
    job = serializers.CharField(max_length=50)


class StartRecruiterConversationSerializer(serializers.Serializer):
    application = serializers.CharField(max_length=50, required=False, allow_blank=True)
    invitation = serializers.CharField(max_length=50, required=False, allow_blank=True)

    def validate(self, attrs):
        if bool(attrs.get('application')) == bool(attrs.get('invitation')):
            raise serializers.ValidationError(
                gettext_lazy('Chọn đúng một hồ sơ ứng tuyển hoặc một lời mời kết nối.')
            )
        return attrs


class MessagesQuerySerializer(serializers.Serializer):
    before = serializers.IntegerField(required=False, min_value=1)
    after = serializers.IntegerField(required=False, min_value=0)
    limit = serializers.IntegerField(required=False, min_value=1, max_value=50, default=30)


class SendMessageSerializer(serializers.Serializer):
    client_id = serializers.UUIDField(required=False, allow_null=True)
    kind = serializers.ChoiceField(
        choices=[Message.Kind.TEXT, Message.Kind.JOB, Message.Kind.CV], default=Message.Kind.TEXT
    )
    body = serializers.CharField(
        required=False, allow_blank=True, trim_whitespace=False, max_length=MAX_BODY_CHARS * 2
    )
    job = serializers.CharField(required=False, allow_blank=True, max_length=50)
    cv = serializers.CharField(required=False, allow_blank=True, max_length=50)
    reply_to = serializers.CharField(required=False, allow_blank=True, max_length=50, default='')


class SendFileSerializer(serializers.Serializer):
    client_id = serializers.UUIDField(required=False, allow_null=True)
    file = serializers.FileField()
    reply_to = serializers.CharField(required=False, allow_blank=True, max_length=50, default='')


class ReactionSerializer(serializers.Serializer):
    emoji = serializers.ChoiceField(choices=REACTION_EMOJIS, allow_blank=True)


class PinMessageSerializer(serializers.Serializer):
    pinned = serializers.BooleanField(default=True)


class MediaQuerySerializer(serializers.Serializer):
    tab = serializers.ChoiceField(choices=MEDIA_TABS)
    before = serializers.IntegerField(required=False, min_value=1)
    limit = serializers.IntegerField(required=False, min_value=1, max_value=50, default=30)


class PresenceQuerySerializer(serializers.Serializer):
    ids = serializers.CharField(required=False, allow_blank=True, max_length=1600, default='')

    def validate_ids(self, value):
        return _csv(value)[:30]


class ReadSerializer(serializers.Serializer):
    seq = serializers.IntegerField(min_value=0)


MAX_ROUND_REVIEWERS = 10


class RoundReviewerSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    email = serializers.CharField(max_length=254)

    def validate_email(self, value):
        try:
            return clean_recipient_email(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages) from error


def _reviewers():
    """Người chấm mời ngay khi đặt lịch (ADR-0045): mỗi người một link email cho vòng này."""
    return RoundReviewerSerializer(
        many=True, required=False, default=list, max_length=MAX_ROUND_REVIEWERS
    )


class InterviewCreateSerializer(serializers.Serializer):
    round_name = serializers.CharField(required=False, allow_blank=True, max_length=100, default='')
    starts_at = serializers.DateTimeField()
    duration_minutes = serializers.IntegerField(min_value=15, max_value=480, default=60)
    mode = serializers.ChoiceField(choices=InterviewAppointment.Mode.choices)
    location = serializers.CharField(required=False, allow_blank=True, max_length=255, default='')
    meeting_url = serializers.URLField(required=False, allow_blank=True, max_length=500, default='')
    note = serializers.CharField(required=False, allow_blank=True, max_length=2000, default='')
    internal_note = serializers.CharField(
        required=False, allow_blank=True, max_length=2000, default=''
    )
    replaces = serializers.CharField(required=False, allow_blank=True, max_length=50, default='')
    reviewers = _reviewers()
    # Không gửi thì người chấm chỉ có link qua file lịch xuất ra (không email rải rác).
    notify_reviewers = serializers.BooleanField(required=False, default=True)

    def validate_reviewers(self, value):
        rows = [
            {'name': item['name'].strip(), 'email': item['email'].strip().lower()} for item in value
        ]
        emails = [row['email'] for row in rows]
        if len(emails) != len(set(emails)):
            raise serializers.ValidationError(_('Mỗi email chỉ mời một lần.'))
        return rows


class ApplicationInterviewCreateSerializer(InterviewCreateSerializer):
    application = serializers.CharField(max_length=50)


class InterviewSlotSerializer(serializers.Serializer):
    application = serializers.CharField(max_length=50)
    starts_at = serializers.DateTimeField()


class ApplicationInterviewBatchSerializer(InterviewCreateSerializer):
    """Nhiều hồ sơ một lần: phần chung như đặt lẻ, giờ riêng từng hồ sơ trong ``slots``
    (trình duyệt xếp nối tiếp hoặc cùng giờ). Không có "Đổi giờ" hàng loạt."""

    starts_at = None
    replaces = None
    slots = InterviewSlotSerializer(many=True, min_length=1, max_length=MAX_BATCH_INTERVIEWS)

    def validate_slots(self, value):
        ids = [item['application'] for item in value]
        if len(set(ids)) != len(ids):
            raise serializers.ValidationError(_('Mỗi hồ sơ chỉ xếp một giờ.'))
        return value


class InterviewUpdateSerializer(serializers.Serializer):
    round_name = serializers.CharField(required=False, allow_blank=True, max_length=100)
    location = serializers.CharField(required=False, allow_blank=True, max_length=255)
    meeting_url = serializers.URLField(required=False, allow_blank=True, max_length=500)
    note = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    internal_note = serializers.CharField(required=False, allow_blank=True, max_length=2000)


def _csv(value):
    return [item.strip() for item in (value or '').split(',') if item.strip()]


class InterviewCalendarQuerySerializer(serializers.Serializer):
    """Khoảng ngày theo lịch Việt Nam ``[date_from, date_to]``; bỏ qua khi lọc theo một hồ sơ
    (lịch sử vòng) hoặc một buổi (thông báo mở đúng buổi đó)."""

    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)
    application = serializers.CharField(required=False, allow_blank=True, max_length=50)
    interview = serializers.CharField(required=False, allow_blank=True, max_length=50)
    job = serializers.CharField(required=False, allow_blank=True, max_length=50)
    member = serializers.CharField(required=False, allow_blank=True, max_length=50)
    mode = serializers.ChoiceField(
        choices=InterviewAppointment.Mode.choices, required=False, allow_blank=True
    )
    status = serializers.CharField(required=False, allow_blank=True, max_length=200)
    q = serializers.CharField(required=False, allow_blank=True, max_length=100)
    scope = serializers.ChoiceField(choices=['mine', 'company'], required=False, default='mine')
    reviewer_email = serializers.EmailField(required=False, allow_blank=True, default='')
    exclude_inactive = serializers.BooleanField(required=False, default=False)

    def validate_reviewer_email(self, value):
        return value.strip().lower()

    def validate_status(self, value):
        statuses = _csv(value)
        allowed = set(InterviewAppointment.Status.values)
        if any(item not in allowed for item in statuses):
            raise serializers.ValidationError(_('Trạng thái lịch hẹn không hợp lệ.'))
        return statuses

    def validate(self, attrs):
        if attrs.get('reviewer_email'):
            attrs['scope'] = 'company'
        if attrs.get('application') or attrs.get('interview'):
            return attrs
        start, end = attrs.get('date_from'), attrs.get('date_to')
        if not start or not end:
            raise serializers.ValidationError(_('Hãy chọn khoảng ngày.'))
        if end < start:
            raise serializers.ValidationError(_('Ngày kết thúc phải sau ngày bắt đầu.'))
        if (end - start).days >= MAX_CALENDAR_RANGE_DAYS:
            raise serializers.ValidationError(
                _('Chỉ xem tối đa %(days)s ngày một lần.') % {'days': MAX_CALENDAR_RANGE_DAYS}
            )
        return attrs


class InterviewExportSerializer(InterviewCalendarQuerySerializer):
    """Xuất lịch (bắt buộc khoảng ngày), ADR-0045: ``scope`` là buổi của tôi hoặc cả công ty;
    ``reviewer_email`` thay phạm vi bằng các buổi trong công ty mà email đó giữ link chấm,
    ra bản cho người chấm."""

    def validate(self, attrs):
        attrs.pop('application', None)
        attrs.pop('interview', None)
        return super().validate(attrs)


class InterviewSummaryQuerySerializer(serializers.Serializer):
    member = serializers.CharField(required=False, allow_blank=True, max_length=50)
    scope = serializers.ChoiceField(choices=['mine', 'company'], required=False, default='mine')


class InterviewConflictQuerySerializer(serializers.Serializer):
    starts_at = serializers.DateTimeField()
    duration_minutes = serializers.IntegerField(min_value=15, max_value=480, default=60)
    reviewers = serializers.CharField(required=False, allow_blank=True, max_length=2600)
    exclude = serializers.CharField(required=False, allow_blank=True, max_length=50)

    def validate_reviewers(self, value):
        return [item.lower() for item in _csv(value)][:MAX_ROUND_REVIEWERS]


class CandidateInterviewQuerySerializer(serializers.Serializer):
    when = serializers.ChoiceField(choices=['upcoming', 'past'], required=False, default='upcoming')


class InterviewRespondSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=INTERVIEW_ACTIONS)
    note = serializers.CharField(required=False, allow_blank=True, max_length=1000, default='')


class InterviewCancelSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, max_length=1000, default='')


class BlockSerializer(serializers.Serializer):
    blocked = serializers.BooleanField()
