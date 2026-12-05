"""Safe PDF previews of private Office documents (employer papers, uploaded CVs)."""

from __future__ import annotations

import hashlib
import logging
import os
import shutil
import signal
import subprocess
import sys
import tempfile
from pathlib import Path

from django.core.cache import cache

from common.storage.r2 import private_media_storage

DOCX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
OFFICE_DOCUMENT_SUFFIXES = {DOCX_CONTENT_TYPE: '.docx'}
PREVIEW_TIMEOUT_SECONDS = 30
MAX_PREVIEW_BYTES = 25 * 1024 * 1024
PREVIEW_CACHE_SECONDS = 10 * 60
PREVIEW_CACHE_MAX_BYTES = 4 * 1024 * 1024
PREVIEW_MAX_CONCURRENT_RENDERS = 2
PREVIEW_SLOT_SECONDS = 2 * PREVIEW_TIMEOUT_SECONDS
SOFFICE_RESOURCE_LIMITS = (
    2 * 1024**3,
    PREVIEW_TIMEOUT_SECONDS,
    100 * 1024**2,
    256,
)
_LIMIT_SHIM = """
import os, resource, sys
address_space, cpu, file_size, open_files = (int(value) for value in sys.argv[1:5])
for limit, value in (
    (resource.RLIMIT_AS, address_space),
    (resource.RLIMIT_CPU, cpu),
    (resource.RLIMIT_FSIZE, file_size),
    (resource.RLIMIT_NOFILE, open_files),
    (resource.RLIMIT_CORE, 0),
):
    resource.setrlimit(limit, (value, value))
try:
    with open('/proc/self/oom_score_adj', 'w') as oom_score:
        oom_score.write('1000')
except OSError:
    pass
os.execvp(sys.argv[5], sys.argv[5:])
"""

logger = logging.getLogger(__name__)


def _soffice_env(home: Path) -> dict[str, str]:
    """Môi trường tối thiểu cho LibreOffice.

    Tệp đầu vào do người dùng tải lên (chưa qua quét virus): tiến trình chuyển đổi
    không được thừa hưởng SECRET_KEY, mật khẩu DB hay key R2 của web process.
    """
    return {
        'HOME': str(home),
        'PATH': os.environ.get('PATH', '/usr/local/bin:/usr/bin:/bin'),
        'LANG': 'C.UTF-8',
        'TMPDIR': str(home),
    }


def _soffice_command(source_path: Path) -> list[str]:
    return [
        sys.executable,
        '-I',
        '-S',
        '-c',
        _LIMIT_SHIM,
        *(str(value) for value in SOFFICE_RESOURCE_LIMITS),
        'soffice',
        f'-env:UserInstallation={(source_path.parent / "libreoffice-profile").as_uri()}',
        '--headless',
        '--nologo',
        '--nodefault',
        '--nolockcheck',
        '--nofirststartwizard',
        '--norestore',
        '--safe-mode',
        '--convert-to',
        'pdf',
        '--outdir',
        str(source_path.parent),
        str(source_path),
    ]


def _kill_process_group(process: subprocess.Popen) -> None:
    try:
        os.killpg(process.pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        pass


def _render_source_to_pdf(source_path: Path) -> bytes | None:
    try:
        process = subprocess.Popen(
            _soffice_command(source_path),
            env=_soffice_env(source_path.parent),
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
    except OSError:
        logger.warning('Office document preview conversion could not start.')
        return None
    try:
        process.communicate(timeout=PREVIEW_TIMEOUT_SECONDS)
    except subprocess.TimeoutExpired:
        logger.warning('Office document preview conversion timed out.')
        return None
    finally:
        _kill_process_group(process)
        process.wait()
    preview_path = source_path.with_suffix('.pdf')
    try:
        if not preview_path.is_file() or preview_path.stat().st_size > MAX_PREVIEW_BYTES:
            return None
        return preview_path.read_bytes()
    except OSError:
        logger.warning('Office document preview conversion failed.')
        return None


def _acquire_render_slot() -> str | None:
    for index in range(PREVIEW_MAX_CONCURRENT_RENDERS):
        key = f'office-preview:slot:{index}'
        if cache.add(key, 1, timeout=PREVIEW_SLOT_SECONDS):
            return key
    return None


def _preview_cache_key(file_url: str) -> str:
    return f'office-preview:v1:{hashlib.sha256(file_url.encode()).hexdigest()}'


def render_office_document_preview(file_url: str, content_type: str) -> bytes | None:
    """Render a supported private Office document to PDF without exposing its URL."""
    suffix = OFFICE_DOCUMENT_SUFFIXES.get(content_type)
    if not suffix:
        return None

    cache_key = _preview_cache_key(file_url)
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    slot = _acquire_render_slot()
    if slot is None:
        logger.info('Office document preview skipped: every render slot is busy.')
        return None
    try:
        preview = _render_from_storage(file_url, suffix)
    finally:
        cache.delete(slot)
    if preview is not None and len(preview) <= PREVIEW_CACHE_MAX_BYTES:
        cache.set(cache_key, preview, PREVIEW_CACHE_SECONDS)
    return preview


def _render_from_storage(file_url: str, suffix: str) -> bytes | None:
    with tempfile.TemporaryDirectory(prefix='office-document-preview-') as directory:
        source_path = Path(directory) / f'source{suffix}'
        try:
            with (
                private_media_storage().open(file_url, 'rb') as source,
                source_path.open('wb') as target,
            ):
                shutil.copyfileobj(source, target)
        except OSError:
            logger.warning('Office document preview source could not be read.')
            return None
        return _render_source_to_pdf(source_path)
