from django.utils.translation import gettext_lazy
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.privacy.domain import NOTE_MAX_LENGTH, export_available_until_at, request_sla_deadline
from apps.privacy.models import DataSubjectRequest
from apps.privacy.selectors import ADMIN_DATA_REQUEST_ORDERING_FIELDS


class DataRequestSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source='get_kind_display', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    export_available_until = serializers.SerializerMethodField()

    class Meta:
        model = DataSubjectRequest
        fields = [
            'public_id',
            'kind',
            'kind_label',
            'status',
            'status_label',
            'note',
            'resolution_note',
            'created_at',
            'handled_at',
            'export_available_until',
        ]
        read_only_fields = fields

    @extend_schema_field(serializers.DateTimeField(allow_null=True))
    def get_export_available_until(self, obj) -> str | None:
        until = export_available_until_at(
            kind=obj.kind,
            status=obj.status,
            handled_at=obj.handled_at,
        )
        return until.isoformat() if until else None


class DataRequestCreateSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=DataSubjectRequest.Kind.choices)
    note = serializers.CharField(
        required=False, allow_blank=True, max_length=NOTE_MAX_LENGTH, default=''
    )


class DataRequestAccountSerializer(serializers.Serializer):
    public_id = serializers.CharField()
    email = serializers.EmailField()
    full_name = serializers.CharField()
    phone = serializers.CharField(allow_blank=True)
    role = serializers.CharField()
    status = serializers.CharField()
    email_verified = serializers.BooleanField()
    is_deleted = serializers.BooleanField()
    deleted_at = serializers.DateTimeField(allow_null=True)
    date_joined = serializers.DateTimeField()
    last_login = serializers.DateTimeField(allow_null=True)


class AdminDataRequestSerializer(DataRequestSerializer):
    account = DataRequestAccountSerializer(source='user', read_only=True)
    handled_by_email = serializers.EmailField(
        source='handled_by.email', read_only=True, allow_null=True, default=None
    )
    handled_by_name = serializers.CharField(
        source='handled_by.full_name', read_only=True, allow_null=True, default=None
    )
    handled_by_public_id = serializers.CharField(
        source='handled_by.public_id', read_only=True, allow_null=True, default=None
    )
    sla_deadline_at = serializers.SerializerMethodField()

    class Meta(DataRequestSerializer.Meta):
        fields = [
            *DataRequestSerializer.Meta.fields,
            'updated_at',
            'sla_deadline_at',
            'account',
            'handled_by_email',
            'handled_by_name',
            'handled_by_public_id',
        ]
        read_only_fields = fields

    @extend_schema_field(serializers.DateTimeField(allow_null=True))
    def get_sla_deadline_at(self, obj) -> str | None:
        deadline = request_sla_deadline(obj.created_at)
        return deadline.isoformat() if deadline else None


class AdminDataRequestAccountDetailSerializer(DataRequestAccountSerializer):
    preferred_language = serializers.CharField()
    active_session_count = serializers.IntegerField()
    oauth_providers = serializers.ListField(child=serializers.CharField())


class AdminDataRequestOtherItemSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source='get_kind_display', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = DataSubjectRequest
        fields = [
            'public_id',
            'kind',
            'kind_label',
            'status',
            'status_label',
            'created_at',
            'handled_at',
        ]
        read_only_fields = fields


class AdminDataRequestAuditEventSerializer(serializers.Serializer):
    public_id = serializers.CharField()
    action = serializers.CharField()
    actor_email = serializers.SerializerMethodField()
    actor_name = serializers.SerializerMethodField()
    actor_public_id = serializers.CharField(source='actor.public_id', allow_null=True, default=None)
    payload = serializers.JSONField()
    created_at = serializers.DateTimeField()

    @extend_schema_field(serializers.CharField())
    def get_actor_email(self, obj) -> str:
        return obj.actor.email if obj.actor else obj.actor_identifier

    @extend_schema_field(serializers.CharField())
    def get_actor_name(self, obj) -> str:
        return obj.actor.full_name if obj.actor else ''


class AdminDataRequestDetailSerializer(AdminDataRequestSerializer):
    account_detail = serializers.SerializerMethodField()
    footprint = serializers.SerializerMethodField()
    blockers = serializers.SerializerMethodField()
    other_requests = serializers.SerializerMethodField()
    audit_events = serializers.SerializerMethodField()

    class Meta(AdminDataRequestSerializer.Meta):
        fields = [
            *AdminDataRequestSerializer.Meta.fields,
            'account_detail',
            'footprint',
            'blockers',
            'other_requests',
            'audit_events',
        ]
        read_only_fields = fields

    def _context_data(self, obj):
        cache = self.context.setdefault('_request_context_cache', {})
        if obj.pk not in cache:
            cache[obj.pk] = self.context['context_loader'](obj)
        return cache[obj.pk]

    @extend_schema_field(AdminDataRequestAccountDetailSerializer)
    def get_account_detail(self, obj) -> dict:
        data = self._context_data(obj)['account_detail']
        return AdminDataRequestAccountDetailSerializer(data).data

    @extend_schema_field(serializers.DictField())
    def get_footprint(self, obj) -> dict:
        return self._context_data(obj)['footprint']

    @extend_schema_field(serializers.ListField(child=serializers.CharField()))
    def get_blockers(self, obj) -> list[str]:
        return self._context_data(obj)['blockers']

    @extend_schema_field(AdminDataRequestOtherItemSerializer(many=True))
    def get_other_requests(self, obj) -> list[dict]:
        rows = self._context_data(obj)['other_requests']
        return AdminDataRequestOtherItemSerializer(rows, many=True).data

    @extend_schema_field(AdminDataRequestAuditEventSerializer(many=True))
    def get_audit_events(self, obj) -> list[dict]:
        events = self._context_data(obj)['audit_events']
        return AdminDataRequestAuditEventSerializer(events, many=True).data


class AdminDataRequestSummarySerializer(serializers.Serializer):
    total = serializers.IntegerField()
    pending = serializers.IntegerField()
    overdue = serializers.IntegerField()
    due_soon = serializers.IntegerField()
    completed = serializers.IntegerField()
    rejected = serializers.IntegerField()
    cancelled = serializers.IntegerField()
    pending_erasure = serializers.IntegerField()
    pending_export = serializers.IntegerField()
    export_active = serializers.IntegerField()
    oldest_pending_at = serializers.DateTimeField(allow_null=True)
    sla_hours = serializers.IntegerField()
    due_soon_hours = serializers.IntegerField()


class AdminDataRequestQuerySerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=DataSubjectRequest.Status.choices, required=False, allow_blank=True
    )
    kind = serializers.ChoiceField(
        choices=DataSubjectRequest.Kind.choices, required=False, allow_blank=True
    )
    role = serializers.ChoiceField(
        choices=[('candidate', 'Candidate'), ('employer', 'Employer')],
        required=False,
        allow_blank=True,
    )
    sla = serializers.ChoiceField(
        choices=[
            ('overdue', 'Overdue'),
            ('due_soon', 'Due soon'),
            ('within_sla', 'Within SLA'),
        ],
        required=False,
        allow_blank=True,
    )
    export_active = serializers.CharField(required=False, allow_blank=True)
    q = serializers.CharField(
        required=False, allow_blank=True, max_length=200, trim_whitespace=True
    )
    created_from = serializers.DateField(required=False)
    created_to = serializers.DateField(required=False)
    ordering = serializers.ChoiceField(
        choices=[
            value for field in ADMIN_DATA_REQUEST_ORDERING_FIELDS for value in (field, f'-{field}')
        ],
        required=False,
        allow_blank=True,
    )
    page = serializers.IntegerField(min_value=1, required=False)

    def validate(self, attrs):
        created_from = attrs.get('created_from')
        created_to = attrs.get('created_to')
        if created_from and created_to and created_from > created_to:
            raise serializers.ValidationError(
                {'created_to': gettext_lazy('Ngày kết thúc phải từ ngày bắt đầu trở đi.')}
            )
        return attrs


class AdminDataRequestDecisionSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, max_length=NOTE_MAX_LENGTH)
