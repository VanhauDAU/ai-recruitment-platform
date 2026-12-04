"""Bước 3 của đối sánh: lưu hồ sơ và vector (`MatchDocument`, `MatchChunk`).

Một tài liệu được xác định bởi (nguồn, hash nội dung, phiên bản trích xuất,
phiên bản mô hình). Cùng bộ đó thì dùng lại hàng đã có, nên CV/tin chỉ được mã
hóa một lần cho tới khi đổi nội dung hoặc đổi mô hình. Trích xuất thất bại
(CV scan, tin quá ngắn) cũng được lưu, với `status = failed` và mã lỗi.
"""

import hashlib
import json
from datetime import timedelta

import numpy as np
from django.db import IntegrityError, transaction
from django.db.models import Count, Q
from django.utils import timezone

from apps.cvs.models import UserCv
from apps.cvs.services import (
    CvDocumentRejected,
    extract_cv_links,
    extract_cv_text,
    open_snapshot_source_pdf,
    open_uploaded_cv_pdf,
)
from apps.skills.domain import UNCOUNTED_GROUPS

from ..models import MatchChunk, MatchDocument
from .encoder import model_version
from .extraction import EXTRACTOR_VERSION, ExtractionError, cv_profile, job_profile, text_cv_profile

# Câu của tin là "query", câu của CV là "passage" (quy ước của E5).
ENCODE_KIND = {MatchDocument.Kind.CV: 'passage', MatchDocument.Kind.JOB: 'query'}
# Vector toàn văn: nối các chunk (trừ tên kỹ năng) rồi cắt cho vừa 512 token.
DOCUMENT_TEXT_MAX_CHARS = 2000


def document_text(profile):
    texts = [chunk['text'] for chunk in profile.get('chunks', []) if chunk['section'] != 'skill']
    return ' '.join(texts)[:DOCUMENT_TEXT_MAX_CHARS]


def content_hash(value):
    payload = json.dumps(value, sort_keys=True, ensure_ascii=False, default=str)
    return hashlib.sha256(payload.encode()).hexdigest()


def _read_pdf(source):
    """(chữ, đích liên kết lưu trong tệp) của một PDF."""
    if source is None:
        raise ExtractionError('cv_text_unavailable')
    with source:
        return extract_cv_text(source, 'pdf'), extract_cv_links(source, 'pdf')


def read_uploaded_cv(cv):
    """(chữ, liên kết) của tệp CV tải lên (DOCX được đổi sang PDF trước khi đọc)."""
    return _read_pdf(open_uploaded_cv_pdf(cv))


def read_snapshot_cv(cv_version):
    """(chữ, liên kết) của tệp đã nộp kèm một hồ sơ ứng tuyển (bản sao riêng của bản chụp)."""
    return _read_pdf(open_snapshot_source_pdf(cv_version))


def file_cv_profile(read, catalog):
    """Hồ sơ của một CV dạng tệp; `read()` trả (chữ, liên kết)."""
    text, links = read()
    return text_cv_profile(text, catalog, links=links)


def job_content_hash(job):
    """Hash của hồ sơ tin; đổi khi nội dung hay trường có cấu trúc của tin đổi.

    Ném `ExtractionError` nếu tin không đủ nội dung để phân tích.
    """
    return content_hash({'extractor': EXTRACTOR_VERSION, 'profile': job_profile(job)})


def encode_profile(profile, kind, encoder):
    """(ma trận vector của các chunk, vector toàn văn hoặc None) của một hồ sơ."""
    texts = [chunk['text'] for chunk in profile.get('chunks', [])]
    vectors = encoder.encode(texts, kind=ENCODE_KIND[kind])
    text = document_text(profile)
    return vectors, (encoder.encode([text], kind=ENCODE_KIND[kind])[0] if text else None)


def cv_source(cv_version):
    """(hash nội dung, hàm tạo hồ sơ) của một phiên bản CV.

    Ba nguồn, theo thứ tự:
    1. Bản chụp hồ sơ ứng tuyển của CV tải lên: đọc đúng tệp đã nộp
       (`source_file_key`), không đọc tệp hiện tại của CV trong thư viện. Ứng viên
       có thể đã thay tệp hoặc xóa CV sau khi nộp (`cv_version.cv` khi đó là None).
    2. Phiên bản của CV tải lên trong thư viện: đọc tệp của CV.
    3. CV tạo trên hệ thống (kể cả bản chụp): đọc `content_json` của phiên bản.
    """
    if cv_version.source_file_key:
        digest = content_hash(
            {'file': cv_version.source_file_key, 'type': cv_version.source_file_type}
        )
        return digest, lambda catalog: file_cv_profile(
            lambda: read_snapshot_cv(cv_version), catalog
        )
    cv = cv_version.cv
    if cv is not None and cv.cv_type == UserCv.CvType.UPLOADED:
        digest = content_hash({'file': cv.file_url, 'type': cv.file_type})
        return digest, lambda catalog: file_cv_profile(lambda: read_uploaded_cv(cv), catalog)
    digest = content_hash(cv_version.content_json)
    return digest, lambda catalog: cv_profile(cv_version.content_json, catalog)


def _existing(kind, source, digest, model_version):
    return (
        MatchDocument.objects.filter(
            kind=kind,
            content_hash=digest,
            extractor_version=EXTRACTOR_VERSION,
            model_version=model_version,
            **source,
        )
        .order_by('-pk')
        .first()
    )


def _make_current(document, source):
    """Đánh dấu `document` là bản hiện hành của nguồn; bản trước của cùng phiên bản thôi hiện hành."""
    if document is None or document.is_current:
        return document
    try:
        with transaction.atomic():
            MatchDocument.objects.filter(
                kind=document.kind,
                extractor_version=document.extractor_version,
                model_version=document.model_version,
                is_current=True,
                **source,
            ).exclude(pk=document.pk).update(is_current=False)
            MatchDocument.objects.filter(pk=document.pk).update(is_current=True)
    except IntegrityError:
        # Một worker khác vừa đánh dấu bản khác của cùng nguồn; giữ bản của nó.
        document.refresh_from_db(fields=['is_current'])
        return document
    document.is_current = True
    return document


def _store(kind, source, digest, build_profile, encoder):
    """Tạo hàng tài liệu (và chunk kèm vector) nếu chưa có; trả hàng đã có nếu trùng khóa.

    Hàng trả về luôn là bản hiện hành của nguồn (`MatchDocument.is_current`).
    """
    document = _existing(kind, source, digest, encoder.version)
    if document is not None:
        return _make_current(document, source)
    try:
        profile, error_code = build_profile(), ''
    except (ExtractionError, CvDocumentRejected) as error:
        profile, error_code = {}, error.code
    chunks = profile.get('chunks', [])
    vectors, embedding = encode_profile(profile, kind, encoder)
    try:
        with transaction.atomic():
            document = MatchDocument.objects.create(
                kind=kind,
                content_hash=digest,
                language=profile.get('language', ''),
                profile_json=profile,
                embedding=None if embedding is None else embedding.tolist(),
                extractor_version=EXTRACTOR_VERSION,
                model_version=encoder.version,
                status=MatchDocument.Status.FAILED if error_code else MatchDocument.Status.READY,
                error_code=error_code,
                **source,
            )
            MatchChunk.objects.bulk_create(
                MatchChunk(
                    document=document,
                    position=chunk['index'],
                    section=chunk['section'],
                    text=chunk['text'],
                    embedding=vector.tolist(),
                )
                for chunk, vector in zip(chunks, vectors, strict=True)
            )
    except IntegrityError:
        # Một worker khác vừa tạo cùng tài liệu.
        document = _existing(kind, source, digest, encoder.version)
    return _make_current(document, source)


def ensure_cv_document(cv_version, *, encoder, catalog):
    digest, build = cv_source(cv_version)
    return _store(
        MatchDocument.Kind.CV, {'cv_version': cv_version}, digest, lambda: build(catalog), encoder
    )


def job_document_hash(job):
    """Như `job_content_hash`, nhưng tin không đủ nội dung vẫn có một hash cố định.

    Nhờ vậy lỗi "tin quá ngắn" cũng lưu được thành một hàng (tài liệu hoặc phân tích
    thất bại) thay vì bị thử lại mãi.
    """
    try:
        return job_content_hash(job)
    except ExtractionError:
        return content_hash({'extractor': EXTRACTOR_VERSION, 'job': job.pk, 'invalid': True})


def ensure_job_document(job, *, encoder):
    """`job` cần nạp sẵn quan hệ bằng `models.jobs_for_profile`."""
    digest = job_document_hash(job)
    return _store(MatchDocument.Kind.JOB, {'job': job}, digest, lambda: job_profile(job), encoder)


# Bản đã bị thay (nội dung CV/tin đổi) chỉ xóa sau chừng này, để phân tích đang chạy
# với bản đó không mất chunk giữa chừng.
SUPERSEDED_GRACE = timedelta(days=1)
PRUNE_BATCH_SIZE = 500


def stale_documents():
    """Tài liệu không đọc lại được nữa.

    - Khác phiên bản trích xuất hoặc mô hình đang chạy: vector và hồ sơ không so được với
      bản đang chạy. Lọc theo cột phiên bản, không theo `is_current`, vì `is_current`
      chỉ có nghĩa trong cùng một cặp phiên bản.
    - Cùng phiên bản nhưng đã bị bản mới hơn của cùng nguồn thay (`is_current=False`).

    Phân tích đã lưu không phụ thuộc tài liệu: kết quả nằm trong `result_json`.
    """
    outdated = ~Q(extractor_version=EXTRACTOR_VERSION) | ~Q(model_version=model_version())
    superseded = Q(is_current=False, updated_at__lt=timezone.now() - SUPERSEDED_GRACE)
    return MatchDocument.objects.filter(outdated | superseded)


def stale_document_summary():
    """[{kind, model_version, extractor_version, documents, chunks}] của các tài liệu sẽ bị xóa."""
    return list(
        stale_documents()
        .values('kind', 'model_version', 'extractor_version')
        .annotate(documents=Count('id', distinct=True), chunks=Count('chunks'))
        .order_by('kind', 'model_version', 'extractor_version')
    )


def prune_stale_documents():
    """Xóa theo lô các tài liệu của `stale_documents` (chunk xóa theo cascade); trả số đã xóa."""
    deleted = 0
    while True:
        ids = list(stale_documents().values_list('pk', flat=True)[:PRUNE_BATCH_SIZE])
        if not ids:
            return deleted
        with transaction.atomic():
            MatchChunk.objects.filter(document_id__in=ids).delete()
            deleted += (
                MatchDocument.objects.filter(pk__in=ids)
                .delete()[1]
                .get(MatchDocument._meta.label, 0)
            )


def chunk_vectors(document):
    """(chunk theo thứ tự, ma trận vector tương ứng) của một tài liệu."""
    chunks = list(document.chunks.order_by('position'))
    matrix = np.array([chunk.embedding for chunk in chunks], dtype=np.float32)
    return chunks, matrix.reshape(len(chunks), -1)


def reassign_document_skill(source_id, target):
    """Hồ sơ đã lưu ghi `skill_id`; khi kỹ năng bị gộp, đổi sang kỹ năng giữ lại.

    Hash nội dung của CV không gồm danh mục kỹ năng nên tài liệu cũ không tự dựng
    lại; sửa thẳng `profile_json` cho đúng mà không phải mã hóa lại vector.
    """
    group = target.group.name if target.group else ''
    replacement = {
        'skill_id': target.pk,
        'name': target.name,
        'group': group,
        'counted': group not in UNCOUNTED_GROUPS,
    }
    changed = []
    for document in MatchDocument.objects.filter(
        profile_json__skills__contains=[{'skill_id': source_id}]
    ):
        entries = document.profile_json['skills']
        has_target = any(entry['skill_id'] == target.pk for entry in entries)
        skills = [
            {**entry, **replacement} if entry['skill_id'] == source_id else entry
            for entry in entries
            if not (has_target and entry['skill_id'] == source_id)
        ]
        document.profile_json = {**document.profile_json, 'skills': skills}
        changed.append(document)
    MatchDocument.objects.bulk_update(changed, ['profile_json'])
    return len(changed)


def refresh_document_skills(skills):
    """Ghi lại tên, nhóm và cờ `counted` của các kỹ năng vừa đổi tên hoặc đổi nhóm.

    Như khi gộp kỹ năng, hồ sơ đã lưu không tự dựng lại nên sửa thẳng `profile_json`.
    """
    entry_of = {
        skill.pk: {
            'name': skill.name,
            'group': skill.group.name if skill.group else '',
            'counted': not (skill.group and skill.group.name in UNCOUNTED_GROUPS),
        }
        for skill in skills
    }
    ids = sorted(entry_of)
    changed = 0
    # Lọc theo từng nhóm id để câu `@>` của PostgreSQL không quá dài.
    for start in range(0, len(ids), 50):
        mentions = Q()
        for skill_id in ids[start : start + 50]:
            mentions |= Q(profile_json__skills__contains=[{'skill_id': skill_id}])
        documents = []
        for document in MatchDocument.objects.filter(mentions).only('pk', 'profile_json'):
            entries = document.profile_json['skills']
            skills_json = [{**entry, **entry_of.get(entry['skill_id'], {})} for entry in entries]
            if skills_json != entries:
                document.profile_json = {**document.profile_json, 'skills': skills_json}
                documents.append(document)
        MatchDocument.objects.bulk_update(documents, ['profile_json'], batch_size=500)
        changed += len(documents)
    return changed
