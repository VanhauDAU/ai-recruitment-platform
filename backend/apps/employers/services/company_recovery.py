"""Gỡ liên kết công ty, quản lý gỡ thành viên và luồng NTD xin rời công ty (ADR-0046)."""

from __future__ import annotations

import hashlib
import json
from datetime import timedelta

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from apps.accounts.api.permissions import require_admin
from apps.accounts.models import User
from apps.accounts.services import (
    StaleImpactToken,
    create_impact_token,
    decode_impact_token,
    record_admin_action,
)
from apps.campaigns.models import RecruitmentCampaign
from apps.jobs.models import Job
from apps.realtime.services import notify_admin_queue
from common.i18n import recipient_language

from ..models import (
    Company,
    CompanyDocument,
    CompanyLeaveRequest,
    CompanyUpdateRequest,
    EmployerCompanyLinkEvent,
    EmployerComplianceHold,
    EmployerNotification,
    EmployerVerificationCase,
    EmployerVerificationEvent,
    RecruiterProfile,
)
from ..models.company_update import REQUESTER_EDITABLE_COMPANY_UPDATE_STATUSES
from ..signals import recruiter_left_company
from .company_handover import (
    close_recruiter_open_resources,
    default_handover_receiver,
    eligible_handover_receiver,
    handover_resources,
    transfer_company_resources,
)
from .company_membership import company_owners
from .company_page_editors import revoke_page_editor_grants_on_unlink
from .notifications import emit_employer_event

COMPANY_UNLINK_OPERATION = 'employer.company.unlink'
LEAVE_AUTO_APPROVE_HOURS = 72


class CompanyUnlinkError(ValueError):
    def __init__(self, code, message, *, blockers=()):
        self.code = code
        self.message = message
        self.blockers = tuple(blockers)
        super().__init__(code)


def _marker(value):
    return value.isoformat() if value else ''


def _locked_identity(user):
    locked_user = User.objects.select_for_update(of=('self',)).get(pk=user.pk)
    recruiter = (
        RecruiterProfile.objects.select_for_update(of=('self',))
        .select_related('company')
        .filter(user=locked_user)
        .first()
    )
    if recruiter is None or recruiter.company_id is None:
        raise CompanyUnlinkError(
            'COMPANY_LINK_NOT_FOUND',
            _('Nhà tuyển dụng hiện không liên kết với công ty nào.'),
        )
    verification_case = (
        EmployerVerificationCase.objects.select_for_update(of=('self',))
        .filter(recruiter=recruiter)
        .first()
    )
    company = Company.objects.select_for_update(of=('self',)).get(pk=recruiter.company_id)
    recruiter.company = company
    if verification_case is not None:
        recruiter._state.fields_cache['verification_case'] = verification_case
    return locked_user, recruiter, verification_case, company


def _identity(user, *, lock):
    if lock:
        return _locked_identity(user)
    recruiter = RecruiterProfile.objects.select_related('company').filter(user=user).first()
    if recruiter is None or recruiter.company_id is None:
        raise CompanyUnlinkError(
            'COMPANY_LINK_NOT_FOUND',
            _('Nhà tuyển dụng hiện không liên kết với công ty nào.'),
        )
    verification_case = EmployerVerificationCase.objects.filter(recruiter=recruiter).first()
    return user, recruiter, verification_case, recruiter.company


def _verification_documents(verification_case, *, recruiter=None, company=None):
    owned = Q(pk__in=[])
    if verification_case is not None:
        owned |= Q(verification_case=verification_case)
    if recruiter is not None:
        owned |= Q(recruiter=recruiter, verification_case__isnull=True, update_request__isnull=True)
    documents = CompanyDocument.objects.filter(owned, is_current=True)
    if company is not None:
        documents = documents.filter(company=company)
    return documents


def _open_update_requests(user, company):
    return CompanyUpdateRequest.objects.filter(
        requested_by=user,
        company=company,
        status__in=REQUESTER_EDITABLE_COMPANY_UPDATE_STATUSES
        | {CompanyUpdateRequest.Status.IN_REVIEW},
    )


def _clean_snapshot(user, recruiter, verification_case, company):
    """Chỉ chặn khi là Quản lý công ty còn thành viên khác; tin tuyển dụng và chiến dịch được
    hệ thống tự bàn giao về Quản lý công ty hoặc tự đóng khi gỡ."""
    case_status = verification_case.status if verification_case is not None else ''
    jobs_qs, campaigns_qs = handover_resources(company, recruiter)
    receiver = default_handover_receiver(company, exclude_recruiter_id=recruiter.pk)
    company_jobs = jobs_qs.count()
    company_campaigns = campaigns_qs.count()
    has_resources = bool(company_jobs or company_campaigns)
    counts = {
        'jobs': Job.objects.filter(posted_by=user).count(),
        'active_jobs': jobs_qs.filter(status=Job.Status.ACTIVE).count(),
        'company_jobs': company_jobs,
        'company_campaigns': company_campaigns,
        'open_campaigns': campaigns_qs.exclude(
            status__in=RecruitmentCampaign.TERMINAL_STATUSES
        ).count(),
        'active_compliance_holds': EmployerComplianceHold.objects.filter(
            recruiter=recruiter,
            status=EmployerComplianceHold.Status.ACTIVE,
        ).count(),
        'other_members': RecruiterProfile.objects.filter(company=company)
        .exclude(pk=recruiter.pk)
        .count(),
        'withdrawn_documents': _verification_documents(
            verification_case, recruiter=recruiter, company=company
        ).count(),
        'cancelled_update_requests': _open_update_requests(user, company).count(),
    }
    blockers = []
    if recruiter.company_role == RecruiterProfile.CompanyRole.OWNER and counts['other_members']:
        blockers.append('COMPANY_OWNER_WITH_MEMBERS')

    withdrawals = []
    if case_status not in {'', EmployerVerificationCase.Status.DRAFT}:
        withdrawals.append('VERIFICATION_CASE')
    if counts['withdrawn_documents']:
        withdrawals.append('VERIFICATION_DOCUMENTS')
    if counts['cancelled_update_requests']:
        withdrawals.append('COMPANY_UPDATE_REQUESTS')

    resource_resolution = (
        'none'
        if not has_resources
        else ('handover_to_owner' if receiver is not None else 'close_open')
    )
    snapshot = {
        'user_public_id': user.public_id,
        'user_status': user.status,
        'auth_revision': user.auth_revision,
        'recruiter_public_id': recruiter.public_id,
        'recruiter_updated_at': _marker(recruiter.updated_at),
        'company_public_id': company.public_id,
        'company_name': company.company_name,
        'company_updated_at': _marker(company.updated_at),
        'company_role': recruiter.company_role,
        'verification_case_public_id': (
            verification_case.public_id if verification_case is not None else ''
        ),
        'verification_case_updated_at': (
            _marker(verification_case.updated_at) if verification_case is not None else ''
        ),
        'counts': counts,
        'blockers': blockers,
        'withdrawals': withdrawals,
        'resource_resolution': resource_resolution,
        'default_receiver_public_id': receiver.public_id if receiver is not None else '',
    }
    encoded = json.dumps(snapshot, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    snapshot['integrity_revision'] = int(hashlib.sha256(encoded.encode()).hexdigest()[:15], 16)
    return snapshot


def _withdraw_company_evidence(user, verification_case, company, *, actor, event):
    recruiter = RecruiterProfile.objects.filter(user=user).first()
    _verification_documents(verification_case, recruiter=recruiter, company=company).update(
        is_current=False
    )
    _open_update_requests(user, company).update(status=CompanyUpdateRequest.Status.CANCELLED)
    notify_admin_queue('recruiter_verification')
    notify_admin_queue('company_updates')
    if verification_case is None:
        return
    previous_status = verification_case.status
    if previous_status != EmployerVerificationCase.Status.DRAFT:
        EmployerVerificationEvent.objects.create(
            verification_case=verification_case,
            actor=actor,
            event_type=EmployerVerificationEvent.EventType.WITHDRAWN_BY_UNLINK,
            payload={
                'company_public_id': company.public_id,
                'previous_status': previous_status,
                'link_event_public_id': event.public_id,
            },
        )
    verification_case.company = None
    verification_case.status = EmployerVerificationCase.Status.DRAFT
    verification_case.verification_method = ''
    verification_case.reviewer = None
    verification_case.submitted_at = None
    verification_case.review_started_at = None
    verification_case.decided_at = None
    verification_case.decision_reason = ''
    verification_case.decision_source = ''
    verification_case.decision_snapshot = {}
    verification_case.lock_version += 1
    verification_case.save()


def _detach_from_company(
    *,
    user,
    recruiter,
    verification_case,
    company,
    actor,
    event_type,
    reason,
    snapshot,
    handed_over,
):
    CompanyLeaveRequest.objects.filter(
        recruiter=recruiter, status=CompanyLeaveRequest.Status.PENDING
    ).update(
        status=CompanyLeaveRequest.Status.CANCELLED,
        decided_by=actor,
        decided_at=timezone.now(),
    )
    event_snapshot = {
        key: value
        for key, value in snapshot.items()
        if key not in {'integrity_revision', 'recruiter_updated_at', 'company_updated_at'}
    }
    event = EmployerCompanyLinkEvent.objects.create(
        recruiter=recruiter,
        company=company,
        actor=actor,
        event_type=event_type,
        reason=reason,
        impact_snapshot=event_snapshot,
    )
    revoke_page_editor_grants_on_unlink(recruiter, actor=actor)
    _withdraw_company_evidence(user, verification_case, company, actor=actor, event=event)
    recruiter.company = None
    recruiter.company_role = ''
    recruiter.save(update_fields=['company', 'company_role', 'updated_at'])
    recruiter_left_company.send(
        sender=RecruiterProfile,
        user=user,
        company_id=company.pk,
        cancel_organized_rounds=not handed_over,
    )
    return event


def _settle_departure_resources(
    company, recruiter, *, actor, resource_action='handover', handover_to=''
):
    """Xử lý tin & chiến dịch khi rời công ty; trả ``True`` nếu đã giao sang người nhận mới."""
    jobs, campaigns = handover_resources(company, recruiter)
    if not jobs.exists() and not campaigns.exists():
        return True
    if resource_action == 'close_open':
        close_recruiter_open_resources(company, recruiter, actor=actor)
        return False
    receiver = (
        eligible_handover_receiver(company, handover_to)
        if handover_to
        else default_handover_receiver(company, exclude_recruiter_id=recruiter.pk)
    )
    if receiver is None or receiver.pk == recruiter.pk:
        if handover_to:
            raise ValidationError(
                {'handover_to': _('Chỉ giao được cho thành viên khác đã xác thực của công ty.')}
            )
        close_recruiter_open_resources(company, recruiter, actor=actor)
        return False
    transfer_company_resources(company, recruiter, receiver, actor=actor)
    return True


def company_unlink_impact(user, *, actor, reason):
    """Preview the unlink; the reason may still be blank (checked on confirm)."""
    require_admin(actor)
    normalized_reason = (reason or '').strip()
    user, recruiter, verification_case, company = _identity(user, lock=False)
    snapshot = _clean_snapshot(user, recruiter, verification_case, company)
    receiver = default_handover_receiver(company, exclude_recruiter_id=recruiter.pk)
    can_apply = not snapshot['blockers']
    return {
        'operation': COMPANY_UNLINK_OPERATION,
        'target': {
            'user_public_id': user.public_id,
            'recruiter_public_id': recruiter.public_id,
            'company_public_id': company.public_id,
            'company_name': company.company_name,
            'company_role': recruiter.company_role,
        },
        'counts': snapshot['counts'],
        'blockers': snapshot['blockers'],
        'withdrawals': snapshot['withdrawals'],
        'resource_resolution': snapshot['resource_resolution'],
        'default_receiver_name': (
            (receiver.user.full_name or receiver.user.email) if receiver is not None else ''
        ),
        'can_apply': can_apply,
        'impact_token': (
            create_impact_token(
                revision=snapshot['integrity_revision'],
                operation=COMPANY_UNLINK_OPERATION,
                resource_key=user.public_id,
                normalized_payload={'reason': normalized_reason, 'snapshot': snapshot},
            )
            if can_apply
            else ''
        ),
    }


@transaction.atomic
def confirm_company_unlink(user, *, actor, reason, impact_token):
    require_admin(actor)
    normalized_reason = (reason or '').strip()
    if not normalized_reason:
        raise CompanyUnlinkError('COMPANY_UNLINK_REASON_REQUIRED', _('Nhập lý do gỡ liên kết.'))
    user, recruiter, verification_case, company = _identity(user, lock=True)
    snapshot = _clean_snapshot(user, recruiter, verification_case, company)
    claims = decode_impact_token(
        impact_token,
        operation=COMPANY_UNLINK_OPERATION,
        resource_key=user.public_id,
        normalized_payload={'reason': normalized_reason, 'snapshot': snapshot},
    )
    if claims['revision'] != snapshot['integrity_revision']:
        raise StaleImpactToken(_('Liên kết công ty đã thay đổi sau khi xem tác động.'))
    if snapshot['blockers']:
        raise CompanyUnlinkError(
            'COMPANY_LINK_NOT_CLEAN',
            _('Cần chuyển quyền quản lý công ty cho thành viên khác trước khi gỡ.'),
            blockers=snapshot['blockers'],
        )

    handed_over = _settle_departure_resources(
        company, recruiter, actor=actor, resource_action='handover'
    )
    event = _detach_from_company(
        user=user,
        recruiter=recruiter,
        verification_case=verification_case,
        company=company,
        actor=actor,
        event_type=EmployerCompanyLinkEvent.EventType.ADMIN_UNLINKED,
        reason=normalized_reason,
        snapshot=snapshot,
        handed_over=handed_over,
    )
    emit_employer_event(
        recipient=user,
        actor=actor,
        event_type=EmployerNotification.EventType.COMPANY_LINK_REMOVED,
        dedupe_key=f'company-link-event:{event.public_id}',
        message=gettext_lazy('Quản trị viên đã gỡ liên kết công ty theo yêu cầu hỗ trợ.'),
        subject_public_id=company.public_id,
        metadata={
            'company_public_id': company.public_id,
            'event_public_id': event.public_id,
        },
    )
    record_admin_action(
        actor=actor,
        action='unlink_employer_company',
        target_type='user',
        target_public_id=user.public_id,
        payload={
            'event_public_id': event.public_id,
            'recruiter_public_id': recruiter.public_id,
            'company_public_id': company.public_id,
            'reason': normalized_reason,
        },
    )
    return event


MEMBER_REMOVAL_BLOCKERS = {
    'COMPANY_OWNER_WITH_MEMBERS': gettext_lazy(
        'Hãy chuyển quyền quản lý trước khi rời vai trò này'
    ),
}


@transaction.atomic
def remove_company_member(
    manager_user,
    member_public_id,
    *,
    reason,
    handover_to=None,
    resource_action='handover',
):
    """Quản lý công ty gỡ một thành viên, tự giao lại công việc (mặc định về chính quản lý)
    hoặc tự đóng các tin đang chạy khi chọn ``resource_action='close_open'``."""
    reason = (reason or '').strip()
    if not reason:
        raise CompanyUnlinkError(
            'COMPANY_MEMBER_REMOVAL_REASON_REQUIRED', _('Nhập lý do gỡ thành viên.')
        )
    manager = RecruiterProfile.objects.select_related('company').filter(user=manager_user).first()
    if (
        manager is None
        or manager.company_id is None
        or not company_owners(manager.company).filter(pk=manager.pk).exists()
    ):
        raise CompanyUnlinkError(
            'COMPANY_MANAGER_REQUIRED', _('Chỉ quản lý công ty đã xác thực mới gỡ được thành viên.')
        )
    target = (
        RecruiterProfile.objects.select_related('user')
        .filter(company_id=manager.company_id, public_id=member_public_id)
        .first()
    )
    if target is None:
        raise CompanyUnlinkError('COMPANY_MEMBER_NOT_FOUND', _('Không tìm thấy thành viên này.'))
    if target.company_role == RecruiterProfile.CompanyRole.OWNER:
        raise CompanyUnlinkError(
            'COMPANY_MANAGER_NOT_REMOVABLE',
            _('Không thể gỡ quản lý công ty. Hãy chuyển quyền quản lý trước.'),
        )

    user, recruiter, verification_case, company = _identity(target.user, lock=True)
    snapshot = _clean_snapshot(user, recruiter, verification_case, company)
    chosen_target = str(handover_to or '').strip()
    if resource_action != 'close_open' and not chosen_target:
        chosen_target = manager.public_id
    handed_over = _settle_departure_resources(
        company,
        recruiter,
        actor=manager_user,
        resource_action=resource_action,
        handover_to=chosen_target if resource_action != 'close_open' else '',
    )
    event = _detach_from_company(
        user=user,
        recruiter=recruiter,
        verification_case=verification_case,
        company=company,
        actor=manager_user,
        event_type=EmployerCompanyLinkEvent.EventType.MEMBER_REMOVED,
        reason=reason,
        snapshot=snapshot,
        handed_over=handed_over,
    )
    with recipient_language(user):
        message = _('Quản lý công ty đã gỡ bạn khỏi %(company)s.') % {
            'company': company.company_name
        }
    emit_employer_event(
        recipient=user,
        actor=manager_user,
        event_type=EmployerNotification.EventType.COMPANY_LINK_REMOVED,
        dedupe_key=f'company-link-event:{event.public_id}',
        message=message,
        subject_public_id=company.public_id,
        metadata={'company_public_id': company.public_id, 'event_public_id': event.public_id},
    )
    return event


@transaction.atomic
def request_company_leave(user, *, reason=''):
    """NTD xin rời công ty: rời ngay nếu công ty chỉ có 1 mình hoặc không còn Owner hoạt động;
    ngược lại tạo yêu cầu chờ Owner duyệt (tự hoàn tất sau 72 giờ)."""
    reason = (reason or '').strip()
    user, recruiter, verification_case, company = _identity(user, lock=True)
    snapshot = _clean_snapshot(user, recruiter, verification_case, company)
    if 'COMPANY_OWNER_WITH_MEMBERS' in snapshot['blockers']:
        raise ValidationError(
            {
                'detail': _(
                    'Bạn đang là quản lý công ty. Hãy chuyển quyền quản lý cho một thành viên '
                    'khác trước khi rời công ty.'
                )
            }
        )

    existing = CompanyLeaveRequest.objects.filter(
        recruiter=recruiter, status=CompanyLeaveRequest.Status.PENDING
    ).first()
    if existing is not None:
        return existing, False

    owners = list(company_owners(company).exclude(pk=recruiter.pk))
    now = timezone.now()
    if not owners:
        # Công ty 1 thành viên hoặc không còn quản lý đang hoạt động: hoàn tất rời ngay.
        close_recruiter_open_resources(company, recruiter, actor=user)
        leave_request = CompanyLeaveRequest.objects.create(
            recruiter=recruiter,
            company=company,
            reason=reason,
            status=CompanyLeaveRequest.Status.AUTO_APPROVED,
            auto_approve_at=now,
            decided_by=user,
            decided_at=now,
        )
        _detach_from_company(
            user=user,
            recruiter=recruiter,
            verification_case=verification_case,
            company=company,
            actor=user,
            event_type=EmployerCompanyLinkEvent.EventType.MEMBER_LEFT,
            reason=reason or 'Nhà tuyển dụng chủ động rời công ty.',
            snapshot=snapshot,
            handed_over=False,
        )
        return leave_request, True

    auto_at = now + timedelta(hours=LEAVE_AUTO_APPROVE_HOURS)
    leave_request = CompanyLeaveRequest.objects.create(
        recruiter=recruiter,
        company=company,
        reason=reason,
        status=CompanyLeaveRequest.Status.PENDING,
        auto_approve_at=auto_at,
    )
    requester_name = user.full_name or user.email
    for owner in owners:
        with recipient_language(owner.user):
            message = _(
                '%(requester)s gửi yêu cầu rời %(company)s. Vui lòng duyệt và chọn phương án '
                'xử lý tin tuyển dụng trong vòng 72 giờ.'
            ) % {'requester': requester_name, 'company': company.company_name}
        emit_employer_event(
            recipient=owner.user,
            actor=user,
            event_type=EmployerNotification.EventType.COMPANY_LEAVE_REQUESTED,
            dedupe_key=f'company-leave-requested:{leave_request.public_id}',
            message=message,
            subject_public_id=leave_request.public_id,
            metadata={'company_public_id': company.public_id},
        )
    return leave_request, False


@transaction.atomic
def cancel_company_leave(user):
    updated = CompanyLeaveRequest.objects.filter(
        recruiter__user=user, status=CompanyLeaveRequest.Status.PENDING
    ).update(
        status=CompanyLeaveRequest.Status.CANCELLED, decided_by=user, decided_at=timezone.now()
    )
    if not updated:
        raise NotFound(_('Không có yêu cầu rời công ty nào đang chờ.'))


@transaction.atomic
def approve_company_leave(owner_user, public_id, *, resource_action='handover', handover_to=''):
    """Quản lý công ty duyệt yêu cầu rời, kèm giao công việc hoặc tự đóng các tin đang chạy."""
    leave_request = (
        CompanyLeaveRequest.objects.select_for_update()
        .select_related('company', 'recruiter__user')
        .filter(public_id=public_id)
        .first()
    )
    if leave_request is None:
        raise NotFound(_('Không tìm thấy yêu cầu rời công ty.'))
    owner = company_owners(leave_request.company).filter(user=owner_user).first()
    if owner is None:
        raise PermissionDenied(_('Chỉ quản lý công ty đã xác thực mới duyệt được yêu cầu này.'))
    if leave_request.status != CompanyLeaveRequest.Status.PENDING:
        raise ValidationError({'detail': _('Yêu cầu rời công ty này đã được xử lý.')})

    departing_user = leave_request.recruiter.user
    user, recruiter, verification_case, company = _identity(departing_user, lock=True)
    if company.pk != leave_request.company_id:
        leave_request.status = CompanyLeaveRequest.Status.CANCELLED
        leave_request.decided_by = owner_user
        leave_request.decided_at = timezone.now()
        leave_request.save(update_fields=['status', 'decided_by', 'decided_at'])
        return leave_request

    snapshot = _clean_snapshot(user, recruiter, verification_case, company)
    chosen_target = str(handover_to or '').strip()
    if resource_action != 'close_open' and not chosen_target:
        chosen_target = owner.public_id
    handed_over = _settle_departure_resources(
        company,
        recruiter,
        actor=owner_user,
        resource_action=resource_action,
        handover_to=chosen_target if resource_action != 'close_open' else '',
    )
    leave_request.status = CompanyLeaveRequest.Status.APPROVED
    leave_request.decided_by = owner_user
    leave_request.decided_at = timezone.now()
    leave_request.save(update_fields=['status', 'decided_by', 'decided_at'])

    _detach_from_company(
        user=user,
        recruiter=recruiter,
        verification_case=verification_case,
        company=company,
        actor=owner_user,
        event_type=EmployerCompanyLinkEvent.EventType.MEMBER_LEFT,
        reason=leave_request.reason or 'Quản lý công ty duyệt yêu cầu rời công ty.',
        snapshot=snapshot,
        handed_over=handed_over,
    )
    with recipient_language(user):
        message = _(
            'Yêu cầu rời %(company)s đã được xác nhận. Bạn có thể liên kết với công ty mới.'
        ) % {'company': company.company_name}
    emit_employer_event(
        recipient=user,
        actor=owner_user,
        event_type=EmployerNotification.EventType.COMPANY_LEAVE_APPROVED,
        dedupe_key=f'company-leave-approved:{leave_request.public_id}',
        message=message,
        subject_public_id=leave_request.public_id,
        metadata={'company_public_id': company.public_id},
    )
    return leave_request


def process_due_company_leave_requests(now=None):
    """Tự động hoàn tất yêu cầu rời công ty quá 72 giờ chưa được phản hồi và đóng tin đang chạy."""
    now = now or timezone.now()
    due_ids = list(
        CompanyLeaveRequest.objects.filter(
            status=CompanyLeaveRequest.Status.PENDING,
            auto_approve_at__lte=now,
        )
        .order_by('auto_approve_at', 'pk')
        .values_list('pk', flat=True)[:100]
    )
    completed = 0
    for pk in due_ids:
        with transaction.atomic():
            req = (
                CompanyLeaveRequest.objects.select_for_update()
                .select_related('company', 'recruiter__user')
                .filter(pk=pk, status=CompanyLeaveRequest.Status.PENDING)
                .first()
            )
            if req is None:
                continue
            departing_user = req.recruiter.user
            if req.recruiter.company_id != req.company_id:
                req.status = CompanyLeaveRequest.Status.CANCELLED
                req.decided_at = now
                req.save(update_fields=['status', 'decided_at'])
                continue
            user, recruiter, verification_case, company = _identity(departing_user, lock=True)
            snapshot = _clean_snapshot(user, recruiter, verification_case, company)
            if 'COMPANY_OWNER_WITH_MEMBERS' in snapshot['blockers']:
                continue
            close_recruiter_open_resources(company, recruiter, actor=user)
            req.status = CompanyLeaveRequest.Status.AUTO_APPROVED
            req.decided_by = user
            req.decided_at = now
            req.save(update_fields=['status', 'decided_by', 'decided_at'])
            _detach_from_company(
                user=user,
                recruiter=recruiter,
                verification_case=verification_case,
                company=company,
                actor=user,
                event_type=EmployerCompanyLinkEvent.EventType.MEMBER_AUTO_LEFT,
                reason=req.reason or 'Tự động hoàn tất rời công ty sau 72 giờ.',
                snapshot=snapshot,
                handed_over=False,
            )
            with recipient_language(user):
                user_msg = _(
                    'Yêu cầu rời %(company)s đã tự động hoàn tất sau 72 giờ. Bạn có thể liên kết '
                    'với công ty mới.'
                ) % {'company': company.company_name}
            emit_employer_event(
                recipient=user,
                actor=user,
                event_type=EmployerNotification.EventType.COMPANY_LEAVE_APPROVED,
                dedupe_key=f'company-leave-auto:{req.public_id}',
                message=user_msg,
                subject_public_id=req.public_id,
                metadata={'company_public_id': company.public_id},
            )
            for owner in company_owners(company):
                with recipient_language(owner.user):
                    owner_msg = _(
                        'Yêu cầu rời công ty của %(requester)s đã tự hoàn tất sau 72 giờ; các tin '
                        'đang chạy đã được tự động đóng.'
                    ) % {'requester': user.full_name or user.email}
                emit_employer_event(
                    recipient=owner.user,
                    actor=user,
                    event_type=EmployerNotification.EventType.COMPANY_LEAVE_APPROVED,
                    dedupe_key=f'company-leave-auto-owner:{req.public_id}',
                    message=owner_msg,
                    subject_public_id=req.public_id,
                    metadata={'company_public_id': company.public_id},
                )
            completed += 1
    return completed
