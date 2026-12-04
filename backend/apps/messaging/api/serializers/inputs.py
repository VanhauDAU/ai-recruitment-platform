"""Kiểm tra đầu vào của ProCV Connect; dữ liệu trả về dựng ở ``services.presenters``."""

from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy
from rest_framework import serializers

from ...domain import (
    INTERVIEW_ACTIONS,
    MAX_BATCH_INTERVIEWS,
    MAX_BODY_CHARS,
    MAX_CALENDAR_RANGE_DAYS,
    MAX_INTERVIEWERS,
    REACTION_EMOJIS,
)
from ...models import InterviewAppointment, Message


class ConversationQuerySerializer(serializers.Serializer):
    q = serializers.CharField(required=False, allow_blank=True, max_length=100)
    unread = serializers.BooleanField(required=False, default=False)
    page = serializers.IntegerField(required=False, min_value=1)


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


class SendFileSerializer(serializers.Serializer):
    client_id = serializers.UUIDField(required=False, allow_null=True)
    file = serializers.FileField()


class ReactionSerializer(serializers.Serializer):
    # Chuỗi rỗng là gỡ cảm xúc của phía mình.
    emoji = serializers.ChoiceField(choices=REACTION_EMOJIS, allow_blank=True)


class ReadSerializer(serializers.Serializer):
    seq = serializers.IntegerField(min_value=0)


def _people():
    return serializers.ListField(
        child=serializers.CharField(max_length=50),
        required=False,
        max_length=MAX_INTERVIEWERS,
    )


class InterviewCreateSerializer(serializers.Serializer):
    round_name = serializers.CharField(required=False, allow_blank=True, max_length=100, default='')
    starts_at = serializers.DateTimeField()
    duration_minutes = serializers.IntegerField(min_value=15, max_value=480, default=60)
    mode = serializers.ChoiceField(choices=InterviewAppointment.Mode.choices)
    location = serializers.CharField(required=False, allow_blank=True, max_length=255, default='')
    meeting_url = serializers.URLField(required=False, allow_blank=True, max_length=500, default='')
    note = serializers.CharField(required=False, allow_blank=True, max_length=2000, default='')
    # Mã tài khoản của đồng nghiệp cùng phỏng vấn (không gồm người đề xuất).
    interviewers = _people()
    # "Đổi giờ": mã vòng bị thay bằng lịch này; bỏ trống là thêm một vòng mới.
    replaces = serializers.CharField(required=False, allow_blank=True, max_length=50, default='')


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
    interviewers = _people()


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

    def validate_status(self, value):
        statuses = _csv(value)
        allowed = set(InterviewAppointment.Status.values)
        if any(item not in allowed for item in statuses):
            raise serializers.ValidationError(_('Trạng thái lịch hẹn không hợp lệ.'))
        return statuses

    def validate(self, attrs):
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
    """Bộ lọc của trang lịch (bắt buộc khoảng ngày) và người nhận tùy chọn: đồng nghiệp
    (``recipient_user``) hoặc người ngoài (``recipient_name``, ``recipient_email``)."""

    recipient_user = serializers.CharField(required=False, allow_blank=True, max_length=50)
    recipient_name = serializers.CharField(required=False, allow_blank=True, max_length=120)
    recipient_email = serializers.EmailField(required=False, allow_blank=True)

    def validate(self, attrs):
        attrs.pop('application', None)
        attrs.pop('interview', None)
        attrs = super().validate(attrs)
        if attrs.get('recipient_email') and not (attrs.get('recipient_name') or '').strip():
            raise serializers.ValidationError({'recipient_name': _('Hãy nhập tên người nhận.')})
        return attrs


class InterviewSummaryQuerySerializer(serializers.Serializer):
    member = serializers.CharField(required=False, allow_blank=True, max_length=50)
    scope = serializers.ChoiceField(choices=['mine', 'company'], required=False, default='mine')


class InterviewConflictQuerySerializer(serializers.Serializer):
    starts_at = serializers.DateTimeField()
    duration_minutes = serializers.IntegerField(min_value=15, max_value=480, default=60)
    interviewers = serializers.CharField(required=False, allow_blank=True, max_length=600)
    exclude = serializers.CharField(required=False, allow_blank=True, max_length=50)

    def validate_interviewers(self, value):
        return _csv(value)[:MAX_INTERVIEWERS]


class CandidateInterviewQuerySerializer(serializers.Serializer):
    when = serializers.ChoiceField(choices=['upcoming', 'past'], required=False, default='upcoming')


class InterviewRespondSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=INTERVIEW_ACTIONS)
    note = serializers.CharField(required=False, allow_blank=True, max_length=1000, default='')


class InterviewCancelSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, max_length=1000, default='')


class BlockSerializer(serializers.Serializer):
    blocked = serializers.BooleanField()


class InterviewReviewRemindSerializer(serializers.Serializer):
    """Người dự buổi cần nhắc; link chấm nhắc ở ``review-links/<id>/remind/`` của hồ sơ."""

    member = serializers.CharField(max_length=50)
