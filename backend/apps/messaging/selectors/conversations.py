"""Đọc hội thoại theo góc nhìn một phía; mọi truy vấn đều lọc theo người gọi."""

from django.db.models import Exists, F, OuterRef, Prefetch, Q

from apps.applications.models import Application, CandidateBlock
from apps.applications.selectors import candidate_published_history_queryset
from apps.cvs.models import UserCv
from apps.employers.models import RecruiterProfile, recruiter_company_ids
from apps.jobs.models import Job

from ..domain import MAX_PINNED_MESSAGES, Role
from ..models import Conversation, ConversationLabel, Message

MESSAGE_PAGE_MAX = 50


def _owned(role, user):
    if role == Role.CANDIDATE:
        return Q(candidate=user)
    return Q(job__posted_by=user, company_id__in=recruiter_company_ids(user))


def _base(user=None):
    queryset = (
        Conversation.objects.select_related(
            'job__company', 'job__posted_by__recruiter_profile', 'company', 'candidate'
        )
        .prefetch_related('job__job_locations__location__parent')
        .annotate(
            is_blocked=Exists(
                CandidateBlock.objects.filter(
                    CandidateBlock.active_q(),
                    company_id=OuterRef('company_id'),
                    candidate_id=OuterRef('candidate_id'),
                )
            )
        )
    )
    if user is None:
        return queryset
    return queryset.prefetch_related(
        Prefetch(
            'labels', queryset=ConversationLabel.objects.filter(owner=user), to_attr='my_labels'
        )
    )


def labels_for(user):
    return ConversationLabel.objects.filter(owner=user)


def conversations_for(user, role, *, query='', unread=False, label=''):
    cleared = 'candidate_cleared_seq' if role == Role.CANDIDATE else 'recruiter_cleared_seq'
    queryset = _base(user).filter(
        _owned(role, user), last_message_at__isnull=False, last_seq__gt=F(cleared)
    )
    query = (query or '').strip()
    if query:
        other = (
            Q(company__company_name__icontains=query)
            if role == Role.CANDIDATE
            else Q(candidate__full_name__icontains=query)
        )
        queryset = queryset.filter(Q(job__title__icontains=query) | other)
    if unread:
        queryset = queryset.filter(**{_unread_field(role): 0})
    if label:
        queryset = queryset.filter(labels__owner=user, labels__public_id=label)
    return queryset.order_by(F('last_message_at').desc(nulls_last=True), '-created_at')


def conversation_for(user, role, public_id, *, for_update=False):
    """Hội thoại của đúng người gọi, hoặc None (không lộ hội thoại của người khác)."""
    queryset = (
        _base(user) if not for_update else Conversation.objects.select_for_update(of=('self',))
    )
    return queryset.filter(_owned(role, user), public_id=public_id).first()


def conversations_by_ids(user, role, public_ids):
    """Chỉ nạp các quan hệ tối thiểu để tính trạng thái hoạt động đối phương."""
    ids = [pid for pid in public_ids if pid][:30]
    if not ids:
        return []
    return list(
        Conversation.objects.select_related(
            'job__posted_by__recruiter_profile', 'candidate'
        ).filter(_owned(role, user), public_id__in=ids)
    )


def current_applications(conversations):
    """``{(job_id, candidate_id): Application}`` hồ sơ hiện hành của các hội thoại, một truy vấn."""
    rows = list(conversations)
    if not rows:
        return {}
    applications = Application.objects.filter(
        is_current=True,
        job_id__in={row.job_id for row in rows},
        candidate_id__in={row.candidate_id for row in rows},
    ).prefetch_related(Prefetch('status_history', queryset=candidate_published_history_queryset()))
    return {(item.job_id, item.candidate_id): item for item in applications}


def messages_page(conversation, *, role, before=None, after=None, limit=30):
    limit = max(1, min(int(limit or 30), MESSAGE_PAGE_MAX))
    queryset = conversation.messages.select_related(
        'interview__application', 'cv_version', 'reply_to'
    ).filter(seq__gt=conversation.cleared_seq(role))
    if after is not None:
        rows = list(queryset.filter(seq__gt=after).order_by('seq')[: limit + 1])
        return rows[:limit], len(rows) > limit
    if before is not None:
        queryset = queryset.filter(seq__lt=before)
    rows = list(queryset.order_by('-seq')[: limit + 1])
    return list(reversed(rows[:limit])), len(rows) > limit


def message_for(conversation, public_id, role=None):
    queryset = Message.objects.select_related(
        'cv_version', 'interview__application', 'reply_to'
    ).filter(conversation=conversation, public_id=public_id)
    if role is not None:
        queryset = queryset.filter(seq__gt=conversation.cleared_seq(role))
    return queryset.first()


def pinned_messages_for(conversation, role):
    return list(
        conversation.messages.filter(
            seq__gt=conversation.cleared_seq(role),
            pinned_at__isnull=False,
            erased_at__isnull=True,
            recalled_at__isnull=True,
        ).order_by('-pinned_at')[:MAX_PINNED_MESSAGES]
    )


def conversation_media_page(conversation, *, role, tab, before=None, limit=30):
    limit = max(1, min(int(limit or 30), MESSAGE_PAGE_MAX))
    queryset = conversation.messages.select_related('cv_version').filter(
        seq__gt=conversation.cleared_seq(role),
        erased_at__isnull=True,
        recalled_at__isnull=True,
    )
    if before is not None:
        queryset = queryset.filter(seq__lt=before)
    if tab == 'images':
        queryset = queryset.filter(kind=Message.Kind.IMAGE).exclude(attachment_key='')
    elif tab == 'files':
        queryset = queryset.filter(
            (Q(kind=Message.Kind.FILE) & ~Q(attachment_key=''))
            | (Q(kind=Message.Kind.CV) & Q(cv_version__isnull=False))
        )
    elif tab == 'links':
        queryset = queryset.filter(kind=Message.Kind.TEXT).filter(
            Q(body__icontains='http://') | Q(body__icontains='https://') | Q(body__icontains='www.')
        )
    rows = list(queryset.order_by('-seq')[: limit + 1])
    return rows[:limit], len(rows) > limit


def _unread_field(role):
    return 'candidate_unread__gt' if role == Role.CANDIDATE else 'recruiter_unread__gt'


def unread_conversation_count(user, role):
    return Conversation.objects.filter(_owned(role, user), **{_unread_field(role): 0}).count()


def applied_jobs_for_candidate(user, limit=50):
    """Hồ sơ hiện hành (chưa rút) kèm hội thoại đã có: cột "Tin tuyển dụng đã ứng tuyển"."""
    applications = list(
        Application.objects.filter(candidate=user, is_current=True)
        .exclude(status=Application.Status.WITHDRAWN)
        .select_related('job__company')
        .prefetch_related(
            Prefetch('status_history', queryset=candidate_published_history_queryset())
        )
        .order_by('-applied_at')[:limit]
    )
    existing = dict(
        Conversation.objects.filter(
            candidate=user, job_id__in=[item.job_id for item in applications]
        ).values_list('job_id', 'public_id')
    )
    blocked = set(
        CandidateBlock.objects.filter(CandidateBlock.active_q(), candidate=user).values_list(
            'company_id', flat=True
        )
    )
    return [
        (
            application,
            existing.get(application.job_id),
            application.job.company_id not in blocked
            and application.candidate_visible_status(application.status_history.all())
            != Application.Status.REJECTED,
        )
        for application in applications
    ]


def shareable_cvs(user, limit=30):
    return UserCv.objects.filter(user=user, latest_version__isnull=False).order_by('-updated_at')[
        :limit
    ]


def shareable_jobs(user, limit=50):
    company_ids = RecruiterProfile.objects.filter(user=user, company__isnull=False).values(
        'company_id'
    )
    return (
        Job.publicly_available_queryset()
        .filter(company_id__in=company_ids)
        .select_related('company')
        .prefetch_related('job_locations__location__parent')
        .order_by('-published_at')[:limit]
    )


def personal_messages(user):
    """Tin người dùng đã gửi trong ProCV Connect, cho bản xuất dữ liệu cá nhân."""
    return [
        {
            'job_title': message.conversation.job.title,
            'company_name': message.conversation.company.company_name,
            'kind': message.kind,
            'body': message.body,
            'file_name': message.attachment_name,
            'created_at': message.created_at,
        }
        for message in Message.objects.filter(sender=user, erased_at__isnull=True)
        .select_related('conversation__job', 'conversation__company')
        .order_by('created_at')
    ]
