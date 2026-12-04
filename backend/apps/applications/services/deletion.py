"""Recruiter permanently deletes closed applications from their workspace.

The row stays so the candidate keeps their history and every rule counting
submissions (reapply limit, reports, response rate) keeps working. Everything the
recruiter held is destroyed: submitted CV copy and its files, cover letter,
contact details, notes, ratings, review links and scorecards (interview rounds
included) and talent-pool entry.
"""

from django.db import transaction
from django.utils import timezone

from apps.cvs.services import purge_application_snapshots
from apps.employers.services import ensure_recruiter_candidate_data_access

from ..models import (
    Application,
    ApplicationReview,
    ApplicationReviewLink,
    ApplicationStatusHistory,
    TalentPoolEntry,
)


def _outcome_announced(application):
    """Closed, and the candidate has been told: nothing is left to undo or send."""
    return (
        application.status in Application.TERMINAL_STATUSES
        and application.candidate_visible_status() == application.status
    )


def _purge(application_ids, *, now):
    applications = Application.objects.filter(pk__in=application_ids)
    version_ids = list(applications.values_list('submitted_cv_version_id', flat=True))
    Application.preferred_locations.through.objects.filter(
        application_id__in=application_ids
    ).delete()
    # Link reviews cascade with their link; member and proxy scorecards go explicitly.
    ApplicationReviewLink.objects.filter(application_id__in=application_ids).delete()
    ApplicationReview.objects.filter(application_id__in=application_ids).delete()
    ApplicationStatusHistory.objects.filter(application_id__in=application_ids).update(note='')
    TalentPoolEntry.objects.filter(
        source_application_id__in=application_ids, removed_at__isnull=True
    ).update(removed_at=now, note='', tags=[])
    applications.update(
        recruiter_deleted_at=now,
        submitted_cv_version=None,
        cover_letter='',
        contact_name='',
        contact_email='',
        contact_phone='',
        employer_note='',
        employer_rating=None,
        allow_ai_analysis=False,
        updated_at=now,
    )
    purge_application_snapshots(version_ids)


@transaction.atomic
def delete_recruiter_applications(recruiter, public_ids):
    """Delete the closed ones among ``public_ids``; returns ``(deleted, skipped)``.

    Earlier submissions of the same candidate to the same job go with the current
    one: they are only reachable through it.
    """
    ensure_recruiter_candidate_data_access(recruiter, lock=True)
    requested = set(public_ids)
    current = list(
        Application.objects.select_for_update(of=('self',))
        .filter(
            public_id__in=requested,
            job__posted_by=recruiter,
            is_current=True,
            recruiter_deleted_at__isnull=True,
        )
        .order_by('pk')
    )
    deletable = [application for application in current if _outcome_announced(application)]
    ids = []
    for application in deletable:
        ids += Application.objects.filter(
            candidate_id=application.candidate_id,
            job_id=application.job_id,
            recruiter_deleted_at__isnull=True,
        ).values_list('pk', flat=True)
    if ids:
        _purge(ids, now=timezone.now())
    return len(deletable), len(requested) - len(deletable)
