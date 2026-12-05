"""Tác vụ nền dựng PDF báo cáo phỏng vấn & đánh giá bằng Chromium (queue cv-export)."""

import logging

from celery import shared_task
from django.utils import translation

from ..services import (
    build_interview_report_pdf,
    fail_interview_report_pdf,
    finish_interview_report_pdf,
    read_pending_interview_report_pdf,
)

logger = logging.getLogger(__name__)


@shared_task(name='apps.applications.tasks.render_interview_report_pdf')
def render_interview_report_pdf(token, language):
    """Render PDF A4 báo cáo phỏng vấn & đánh giá ứng viên trong worker Chromium."""
    job = read_pending_interview_report_pdf(token)
    if not job or 'document' not in job:
        return
    user_id = job['user_id']
    try:
        with translation.override(language):
            pdf = build_interview_report_pdf(job['document'])
    except Exception:  # noqa: BLE001 - chỉ trả trạng thái cho phía nhà tuyển dụng
        logger.warning('Interview report PDF export failed for user %s.', user_id, exc_info=True)
        fail_interview_report_pdf(token, user_id)
        return
    finish_interview_report_pdf(token, user_id, pdf, job.get('filename', 'bao-cao-phong-van.pdf'))
