"""Tự động hoàn tất yêu cầu rời công ty quá hạn 72 giờ chưa có phản hồi (ADR-0046)."""

from celery import shared_task

from ..services import process_due_company_leave_requests as _process_due


@shared_task(name='apps.employers.tasks.company_leave.process_due_company_leave_requests')
def process_due_company_leave_requests():
    return _process_due()
