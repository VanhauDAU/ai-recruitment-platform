"""Read side of the talent pool, including re-matching to a new job."""

from django.db.models import Exists, OuterRef, Q

from apps.employers.models import recruiter_company_ids
from apps.jobs.models import Job
from apps.jobs.selectors import job_similarity_scores, publicly_available_job_filter

from ..models import (
    Application,
    CandidateBlock,
    CandidateSearchInvitation,
    TalentPoolEntry,
    TalentPoolInvitation,
)

MIN_SUGGESTION_SCORE = 20


def recruiter_talent_pool_queryset(recruiter, *, q='', tag=''):
    queryset = (
        TalentPoolEntry.objects.filter(
            TalentPoolEntry.active_q(),
            Q(source_application__isnull=True)
            | Q(source_application__job__company_id__in=recruiter_company_ids(recruiter)),
            recruiter=recruiter,
        )
        .select_related('candidate', 'source_application__job')
        .order_by('-created_at', '-id')
    )
    if q:
        queryset = queryset.filter(
            Q(candidate__full_name__icontains=q)
            | Q(candidate__email__icontains=q)
            | Q(note__icontains=q)
            | Q(source_application__job__title__icontains=q)
        )
    if tag:
        queryset = queryset.filter(tags__contains=[tag])
    return queryset


def recruiter_talent_pool_jobs_queryset(recruiter, *, public_only=False):
    """Jobs the recruiter posted: match suggestions to any, invite only to public ones."""
    jobs = Job.objects.select_related('company').filter(
        posted_by=recruiter, company_id__in=recruiter_company_ids(recruiter)
    )
    if public_only:
        jobs = jobs.filter(publicly_available_job_filter())
    return jobs


def candidate_talent_pool_queryset(candidate):
    return (
        TalentPoolEntry.objects.filter(TalentPoolEntry.active_q(), candidate=candidate)
        .select_related('source_application__job__company')
        .order_by('-created_at', '-id')
    )


def candidate_search_invitations_queryset(candidate):
    """Lời mời kết nối ứng viên nhận được từ Tìm CV, mới nhất trước."""
    return (
        CandidateSearchInvitation.objects.filter(candidate=candidate)
        .select_related('job__company')
        .order_by('-invited_at', '-id')
    )


def recruiter_connection_invitations_queryset(
    recruiter, *, campaign='', status='', invited_from=None, invited_to=None
):
    """Lời mời kết nối gửi từ Tìm CV về các tin NTD đang phụ trách, mới nhất trước.

    Theo người đăng tin (`job.posted_by`) như ProCV Connect, nên bàn giao tin thì lời mời
    đi theo. Lọc ngày theo ngày gửi ở múi giờ hệ thống.
    """
    queryset = (
        CandidateSearchInvitation.objects.filter(
            job__posted_by=recruiter, job__company_id__in=recruiter_company_ids(recruiter)
        )
        .select_related('job__campaign')
        .order_by('-invited_at', '-id')
    )
    if campaign:
        queryset = queryset.filter(job__campaign__public_id=campaign)
    if status:
        queryset = queryset.filter(status=status)
    if invited_from:
        queryset = queryset.filter(invited_at__date__gte=invited_from)
    if invited_to:
        queryset = queryset.filter(invited_at__date__lte=invited_to)
    return queryset


def talent_suggestions_for_job(recruiter, job, *, limit=20):
    """Pool members ranked by how close the job they applied to is to ``job``.

    Excludes people who already applied to ``job`` or are blocked; flags those
    already invited. The ranking only compares jobs, never profile data.
    """
    entries = list(
        recruiter_talent_pool_queryset(recruiter)
        .exclude(Exists(Application.objects.filter(job=job, candidate_id=OuterRef('candidate_id'))))
        .exclude(
            Exists(
                CandidateBlock.objects.filter(
                    CandidateBlock.active_q(),
                    company_id=job.company_id,
                    candidate_id=OuterRef('candidate_id'),
                )
            )
        )
        .annotate(
            already_invited=Exists(
                TalentPoolInvitation.objects.filter(entry_id=OuterRef('pk'), job=job)
            )
        )
        .filter(source_application__isnull=False)
    )
    scores = job_similarity_scores(job, [entry.source_application.job_id for entry in entries])
    ranked = []
    for entry in entries:
        score, reasons = scores.get(entry.source_application.job_id, (0, []))
        if score >= MIN_SUGGESTION_SCORE:
            ranked.append({'entry': entry, 'score': score, 'reasons': reasons})
    ranked.sort(key=lambda item: (item['score'], item['entry'].created_at), reverse=True)
    return ranked[:limit]
