"""Tệp iCalendar một sự kiện (RFC 5545): cùng UID qua mọi lần cập nhật, hủy thì METHOD:CANCEL."""

from datetime import UTC

from django.utils import timezone


def _stamp(value):
    return value.astimezone(UTC).strftime('%Y%m%dT%H%M%SZ')


def _escape(text):
    return (
        str(text or '')
        .replace('\\', '\\\\')
        .replace(';', '\\;')
        .replace(',', '\\,')
        .replace('\n', '\\n')
    )


def calendar_event(
    *, uid, sequence, start, end, summary, location='', description='', cancelled=False
):
    """``sequence`` phải tăng sau mỗi lần đổi để lịch của người nhận ghi đè sự kiện cũ."""
    lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//ProCV//ProCV Connect//VI',
        f'METHOD:{"CANCEL" if cancelled else "PUBLISH"}',
        'BEGIN:VEVENT',
        f'UID:{uid}',
        f'SEQUENCE:{sequence}',
        f'DTSTAMP:{_stamp(timezone.now())}',
        f'DTSTART:{_stamp(start)}',
        f'DTEND:{_stamp(end)}',
        f'SUMMARY:{_escape(summary)}',
        f'LOCATION:{_escape(location)}',
        f'DESCRIPTION:{_escape(description)}',
        f'STATUS:{"CANCELLED" if cancelled else "CONFIRMED"}',
        'END:VEVENT',
        'END:VCALENDAR',
    ]
    return '\r\n'.join(lines) + '\r\n'
