"""Hằng số và quy tắc thời hạn thuần cho yêu cầu dữ liệu cá nhân (Luật 91/2025/QH15; 72 giờ là hạn nội bộ, chặt hơn luật)."""

from datetime import timedelta

DATA_REQUEST_SLA_HOURS = 72
DATA_REQUEST_DUE_SOON_HOURS = 48
EXPORT_DOWNLOAD_DAYS = 7
NOTE_MAX_LENGTH = 1000


def request_sla_deadline(created_at):
    if not created_at:
        return None
    return created_at + timedelta(hours=DATA_REQUEST_SLA_HOURS)


def export_available_until_at(*, kind, status, handled_at):
    if kind != 'export' or status != 'completed' or not handled_at:
        return None
    return handled_at + timedelta(days=EXPORT_DOWNLOAD_DAYS)
