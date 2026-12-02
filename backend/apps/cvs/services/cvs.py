"""Write workflows for candidate-owned CVs."""

import logging
from copy import deepcopy
from hashlib import sha256
from io import BytesIO
from uuid import uuid4

from django.core.cache import cache
from django.core.files.storage import default_storage
from django.db import transaction
from django.db.models import Q

from common.files.office_preview import DOCX_CONTENT_TYPE, render_office_document_preview
from common.storage.r2 import private_media_storage

from ..models import CvAccessLog, CvExport, CvSharedLink, CvVersion, UserCv
from .cv_document import read_cv_document
from .imports import validate_import_upload
from .quota import ensure_cv_quota
from .recruiter_search import RecruiterConsentRequired, recruiter_visibility_granted
from .upload_claims import (
    CV_SOURCE_CLAIM_SCOPE,
    claim_candidate_upload,
    claimed_candidate_upload,
    open_clean_candidate_upload,
    release_candidate_cv_source,
)
from .versions import create_initial_document, create_version

ALLOWED_UPLOAD_TYPES = {'pdf', 'docx'}

logger = logging.getLogger(__name__)


class UnsupportedCvUpload(ValueError):
    """Raised when an upload is not a supported CV document."""


def _delete_storage_keys(keys):
    for key in {key for key in keys if key}:
        try:
            default_storage.delete(key)
        except Exception:  # noqa: BLE001 - any storage backend error; the DB delete must win
            # Database deletion is authoritative. A storage retry/retention job
            # can clean an unavailable object store without retaining the CV.
            logger.warning('Could not delete CV file %s after deleting the CV.', key, exc_info=True)


@transaction.atomic
def purge_application_snapshots(version_ids):
    """Destroy submitted CV copies no application holds any more, files included.

    Access logs survive without the version: who opened a CV stays on record.
    """
    versions = CvVersion.objects.filter(
        pk__in=[pk for pk in version_ids if pk],
        version_kind=CvVersion.VersionKind.APPLICATION_SNAPSHOT,
        submitted_applications__isnull=True,
    )
    ids = list(versions.values_list('pk', flat=True))
    source_keys = [key for key in versions.values_list('source_file_key', flat=True) if key]
    exports = CvExport.objects.filter(version_id__in=ids)
    export_keys = list(exports.values_list('storage_key', flat=True))
    CvAccessLog.objects.filter(version_id__in=ids).update(version=None)
    CvSharedLink.objects.filter(version_id__in=ids).delete()
    exports.delete()
    CvVersion.objects.filter(pk__in=ids).delete()

    def delete_files():
        _delete_storage_keys(export_keys)
        for key in source_keys:
            private_media_storage().delete(key)

    transaction.on_commit(delete_files)


@transaction.atomic
def permanently_delete_cv(*, cv, actor):
    """Permanently remove one owner CV and all library-only artifacts.

    A submitted application is legally/product-wise independent of the user's
    library. Its immutable application snapshot is retained, but detached from
    the removed CV aggregate; every other version, draft, share, export, import
    source and access log is deleted.
    """
    from apps.applications.models import Application

    locked_cv = UserCv.objects.select_for_update().get(pk=cv.pk)
    if locked_cv.user_id != actor.pk:
        raise ValueError('Only the CV owner can permanently delete it.')

    applications = Application.objects.filter(cv=locked_cv).select_related('submitted_cv_version')
    # Applications the recruiter deleted keep the library pointer but no snapshot.
    held = applications.filter(submitted_cv_version__isnull=False)
    snapshot_ids = list(held.values_list('submitted_cv_version_id', flat=True))
    if held.exclude(
        submitted_cv_version__version_kind=CvVersion.VersionKind.APPLICATION_SNAPSHOT,
    ).exists():
        raise ValueError('Cannot delete a CV with an invalid application snapshot.')

    source_asset = claimed_candidate_upload(
        claim_scope=CV_SOURCE_CLAIM_SCOPE,
        claim_reference=locked_cv.public_id,
    )
    storage_keys = [locked_cv.thumbnail_url]
    if source_asset is None:
        storage_keys.append(locked_cv.file_url)
    # Everything but the snapshots an application still holds goes, including a
    # snapshot no application points at. Exports and shares of those versions
    # are matched by version too: a recruiter's export has ``cv`` NULL.
    removed_versions = CvVersion.objects.filter(cv=locked_cv).exclude(pk__in=snapshot_ids)
    owned = Q(cv=locked_cv) | Q(version__in=removed_versions)
    exports = CvExport.objects.filter(owned)
    storage_keys.extend(exports.values_list('storage_key', flat=True))

    # These rows protect immutable versions at the database layer; remove
    # library-owned artifacts before deleting their owning aggregate. Access
    # logs keyed by a library version only (``cv`` NULL) go too; logs of
    # application snapshots stay with the snapshot.
    CvAccessLog.objects.filter(cv=locked_cv).delete()
    CvAccessLog.objects.filter(version__cv=locked_cv).exclude(version_id__in=snapshot_ids).delete()
    CvSharedLink.objects.filter(owned).delete()
    exports.delete()

    # Application snapshot rows remain but no longer point to an active library
    # CV. `CvVersion.cv` is SET_NULL for exactly this retention boundary.
    applications.update(cv=None)
    removed_versions.delete()
    cv_public_id = locked_cv.public_id
    locked_cv.delete()
    if source_asset is not None:
        release_candidate_cv_source(owner=actor, cv_public_id=cv_public_id)
    transaction.on_commit(lambda: _delete_storage_keys(storage_keys))


def upload_cv(user, upload, title='', *, source=UserCv.Source.UPLOADED):
    file_type = upload.name.rsplit('.', 1)[-1].lower() if '.' in upload.name else ''
    if file_type not in ALLOWED_UPLOAD_TYPES:
        raise UnsupportedCvUpload('Only PDF or DOCX files are supported.')
    read_cv_document(upload, file_type)

    path = default_storage.save(f'cvs/uploads/{user.public_id}/{uuid4().hex}.{file_type}', upload)
    try:
        with transaction.atomic():
            ensure_cv_quota(user)
            cv = UserCv.objects.create(
                user=user,
                cv_type=UserCv.CvType.UPLOADED,
                source=source,
                title=title or upload.name,
                file_url=path,
                file_name=upload.name,
                file_type=file_type,
            )
            create_initial_document(cv, user, version_kind='imported')
            return cv
    except Exception:
        default_storage.delete(path)
        raise


def import_uploaded_cv(actor, upload, title=''):
    """Create an uploaded CV through the explicit import contract (source `imported`)."""
    return upload_cv(actor, upload, title, source=UserCv.Source.IMPORTED)


def _open_source_pdf(file_key, file_type):
    """A stored CV file as a PDF stream; DOCX is converted on the fly. None if unreadable."""
    if not file_key:
        return None
    if file_type == 'docx':
        preview = render_office_document_preview(file_key, DOCX_CONTENT_TYPE)
        return BytesIO(preview) if preview is not None else None
    if file_type != 'pdf':
        return None
    try:
        return private_media_storage().open(file_key, 'rb')
    except OSError:
        return None


def open_uploaded_cv_pdf(cv):
    """Open an uploaded CV's original file as a PDF stream for its owner."""
    if cv.cv_type != UserCv.CvType.UPLOADED:
        return None
    return _open_source_pdf(cv.file_url, cv.file_type)


# A submitted file never changes (each application owns a private copy), so small PDFs
# are kept in the cache: reopening an application no longer waits on object storage.
SNAPSHOT_PDF_CACHE_SECONDS = 6 * 60 * 60
SNAPSHOT_PDF_CACHE_MAX_BYTES = 5 * 1024 * 1024


def _snapshot_pdf_cache_key(file_key):
    return f'cv-snapshot-pdf:{sha256(file_key.encode()).hexdigest()}'


def open_snapshot_source_pdf(version):
    """The file submitted with an application, as a PDF stream; None for builder CVs."""
    if not version.source_file_key or version.source_file_type != 'pdf':
        return _open_source_pdf(version.source_file_key, version.source_file_type)
    cache_key = _snapshot_pdf_cache_key(version.source_file_key)
    cached = cache.get(cache_key)
    if cached is not None:
        return BytesIO(cached)
    stream = _open_source_pdf(version.source_file_key, version.source_file_type)
    if stream is None:
        return None
    with stream:
        data = stream.read(SNAPSHOT_PDF_CACHE_MAX_BYTES + 1)
        if len(data) > SNAPSHOT_PDF_CACHE_MAX_BYTES:
            data += stream.read()
        else:
            cache.set(cache_key, data, SNAPSHOT_PDF_CACHE_SECONDS)
    return BytesIO(data)


@transaction.atomic
def import_uploaded_cv_from_session(*, actor, upload_session_public_id, title=''):
    """Create an uploaded CV from a scanner-approved private object."""
    ensure_cv_quota(actor)
    cv = UserCv.objects.create(
        user=actor,
        cv_type=UserCv.CvType.UPLOADED,
        source=UserCv.Source.IMPORTED,
        title=title or 'CV đã tải lên',
    )
    asset = claim_candidate_upload(
        owner=actor,
        session_public_id=upload_session_public_id,
        claim_scope=CV_SOURCE_CLAIM_SCOPE,
        claim_reference=cv.public_id,
    )
    with open_clean_candidate_upload(asset) as upload:
        # Cùng chuẩn với upload trực tiếp: định dạng/chữ ký, dung lượng, nội dung là CV.
        file_type = validate_import_upload(upload)
        read_cv_document(upload, file_type)

    cv.title = title or asset.original_filename
    cv.file_url = asset.storage_key
    cv.file_name = asset.original_filename[:255]
    cv.file_type = file_type
    cv.save(update_fields=['title', 'file_url', 'file_name', 'file_type', 'updated_at'])
    create_initial_document(cv, actor, version_kind='imported')
    return cv


@transaction.atomic
def duplicate_cv(*, cv, actor, title=''):
    """Copy a builder CV's latest immutable version into a new independent draft."""
    source_cv = (
        UserCv.objects.select_for_update(of=('self',))
        .select_related(
            'template',
            'position',
            'latest_version__template_version',
        )
        .get(pk=cv.pk)
    )
    if source_cv.user_id != actor.pk:
        raise ValueError('Only the CV owner can duplicate it.')
    if source_cv.is_deleted:
        raise ValueError('Archived CVs must be restored before duplication.')
    if source_cv.cv_type != UserCv.CvType.BUILDER:
        raise ValueError('Only builder CVs can be duplicated.')
    source_version = source_cv.latest_version
    if source_version is None:
        raise ValueError('This CV has no immutable version to duplicate.')
    ensure_cv_quota(actor)

    content_json = deepcopy(source_version.content_json)
    layout_json = deepcopy(source_version.layout_json)
    style_json = deepcopy(source_version.style_json)
    duplicate = UserCv.objects.create(
        user=actor,
        template=source_cv.template,
        position=source_cv.position,
        cv_type=UserCv.CvType.BUILDER,
        source=UserCv.Source.BUILDER,
        title=title or f'{source_cv.title} (copy)',
        language=source_cv.language,
    )
    create_version(
        cv=duplicate,
        actor=actor,
        content_json=content_json,
        layout_json=layout_json,
        style_json=style_json,
        version_kind=CvVersion.VersionKind.INITIAL,
        template_version=source_version.template_version,
        parent_version=None,
        create_or_replace_draft=True,
    )
    return UserCv.objects.select_related(
        'template',
        'current_template_version',
        'latest_version',
        'published_version',
    ).get(pk=duplicate.pk)


UNCHANGED = object()


@transaction.atomic
def update_cv_metadata(
    *,
    cv,
    actor,
    title=None,
    is_default=None,
    position=UNCHANGED,
    position_level=None,
    recruiter_searchable=None,
):
    """Update the small mutable CV aggregate owned by the candidate.

    Draft document changes intentionally stay on the optimistic-locking draft
    endpoint.  The account library only needs a title, one active default CV
    and at most one CV open to recruiter search, so this service makes those
    invariants explicit.  The target position
    (`JobCategory`, ``None`` clears it) and desired `Job.PositionLevel` are the
    candidate-chosen matching fields of CVT-3; they are never printed on the CV.
    """
    locked_cv = UserCv.objects.select_for_update().get(pk=cv.pk)
    if locked_cv.user_id != actor.pk:
        raise ValueError('Only the CV owner can update its metadata.')

    if is_default is True or recruiter_searchable is True:
        # Serialise updates across a candidate's CVs.  The database constraints
        # remain the final guard if this service is ever bypassed.
        actor.__class__.objects.select_for_update().get(pk=actor.pk)
    if is_default is True:
        UserCv.objects.filter(user_id=actor.pk, is_deleted=False, is_default=True).exclude(
            pk=locked_cv.pk,
        ).update(is_default=False)

    update_fields = []
    if title is not None and locked_cv.title != title:
        locked_cv.title = title
        update_fields.append('title')
    if is_default is not None and locked_cv.is_default != is_default:
        locked_cv.is_default = is_default
        update_fields.append('is_default')
    if position is not UNCHANGED and locked_cv.position_id != getattr(position, 'pk', None):
        locked_cv.position = position
        update_fields.append('position')
    if position_level is not None and locked_cv.position_level != position_level:
        locked_cv.position_level = position_level
        update_fields.append('position_level')
    if recruiter_searchable is not None and locked_cv.recruiter_searchable != recruiter_searchable:
        if recruiter_searchable and not recruiter_visibility_granted(actor):
            raise RecruiterConsentRequired()
        if recruiter_searchable:
            # Only one CV per candidate is searchable: turning this one on turns
            # the previous one off (constraint ``uq_user_searchable_cv``).
            UserCv.objects.filter(user_id=actor.pk, recruiter_searchable=True).exclude(
                pk=locked_cv.pk
            ).update(recruiter_searchable=False)
        locked_cv.recruiter_searchable = recruiter_searchable
        update_fields.append('recruiter_searchable')
    if update_fields:
        locked_cv.save(update_fields=[*update_fields, 'updated_at'])
    return locked_cv
