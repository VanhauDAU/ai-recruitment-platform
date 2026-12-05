"""Xuất lịch phỏng vấn chuẩn khổ giấy A4 Ngang (Excel 1 tab & PDF có mã QR, ADR-0044).

Hai chế độ theo đúng người đọc:
- ``briefing`` ("Bàn giao người phỏng vấn"): nhóm theo Thứ/Ngày, ẩn SĐT/email ứng viên và ẩn
  điểm chấm của người khác (đảm bảo chấm độc lập), hiển thị lưu ý chuẩn bị, link ngắn/QR đọc
  CV & gửi phiếu chấm và cột rộng để ghi chú tay trên giấy A4.
- ``operations`` ("Điều phối / Tổng hợp HR"): đầy đủ liên hệ ứng viên (ở buổi người xuất tổ
  chức), trạng thái xác nhận, lời nhắn ứng viên và chi tiết tiến độ/kết quả từng người chấm
  trên cùng một trang tính duy nhất.
"""

import base64
import math
from collections import defaultdict
from io import BytesIO
from uuid import uuid4

from django.core.cache import cache
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy
from rest_framework.exceptions import ValidationError

from apps.applications.models import ApplicationReview
from apps.applications.services import (
    active_review_links,
    link_url,
)
from common.files.qr_svg import inline_qr_svg
from common.files.xlsx_report import (
    BORDER,
    BRAND,
    FORMULA_START,
    LINK_COLOR,
    LOGO_HEIGHT_PX,
    LOGO_PATH,
    MUTED,
    brand_site,
    exported_at_text,
)
from common.pdf.browser import PdfRenderingError, render_html_pdf
from common.vietnam_time import vietnam_now

from ..domain import InterviewAccess
from ..models import InterviewAppointment

Status = InterviewAppointment.Status
SCHEDULE_PDF_TTL_SECONDS = 15 * 60
HEADER_BG = 'F3F4F6'
DAY_BANNER_BG = 'F9FAFB'
INK_PRIMARY = '111827'
INK_SECONDARY = '374151'

DISPLAY_LABELS = {
    'awaiting': gettext_lazy('Chờ ứng viên xác nhận'),
    'confirmed': gettext_lazy('Đã xác nhận'),
    'ongoing': gettext_lazy('Đang diễn ra'),
    'done': gettext_lazy('Đã diễn ra'),
    'reschedule_requested': gettext_lazy('Ứng viên xin đổi giờ'),
    'declined': gettext_lazy('Ứng viên từ chối'),
    'cancelled': gettext_lazy('Đã hủy'),
    'superseded': gettext_lazy('Đã đổi giờ'),
    'expired': gettext_lazy('Quá giờ chưa trả lời'),
}
MODE_LABELS = {
    'onsite': gettext_lazy('Trực tiếp'),
    'online': gettext_lazy('Trực tuyến'),
    'phone': gettext_lazy('Điện thoại'),
}
WEEKDAYS = (
    gettext_lazy('Thứ Hai'),
    gettext_lazy('Thứ Ba'),
    gettext_lazy('Thứ Tư'),
    gettext_lazy('Thứ Năm'),
    gettext_lazy('Thứ Sáu'),
    gettext_lazy('Thứ Bảy'),
    gettext_lazy('Chủ Nhật'),
)


def _pdf_job_key(token):
    return f'interview-schedule-pdf:{token}'


def request_interview_schedule_pdf(user_id, document, filename):
    """Lưu tài liệu đã chuẩn hóa vào cache và trả token để worker Chromium render PDF."""
    token = uuid4().hex
    cache.set(
        _pdf_job_key(token),
        {
            'status': 'pending',
            'user_id': user_id,
            'document': document,
            'filename': filename,
        },
        SCHEDULE_PDF_TTL_SECONDS,
    )
    return token


def read_pending_interview_schedule_pdf(token):
    return cache.get(_pdf_job_key(token))


def interview_schedule_pdf_job(user_id, token):
    """Chỉ trả kết quả PDF cho đúng người đã yêu cầu xuất (chặn truy cập chéo PII)."""
    job = cache.get(_pdf_job_key(token))
    return job if job and job.get('user_id') == user_id else None


def finish_interview_schedule_pdf(token, user_id, pdf, filename):
    cache.set(
        _pdf_job_key(token),
        {'status': 'ready', 'user_id': user_id, 'pdf': pdf, 'filename': filename},
        SCHEDULE_PDF_TTL_SECONDS,
    )


def fail_interview_schedule_pdf(token, user_id):
    cache.set(
        _pdf_job_key(token),
        {'status': 'failed', 'user_id': user_id},
        SCHEDULE_PDF_TTL_SECONDS,
    )


def _name(user):
    return (user.full_name or user.email) if user else ''


def _person(user):
    profile = getattr(user, 'recruiter_profile', None)
    position = profile.position_title if profile else ''
    return f'{_name(user)} ({position})' if position else _name(user)


def _short_url(url):
    text = (url or '').strip()
    for prefix in ('https://', 'http://'):
        if text.startswith(prefix):
            return text[len(prefix) :]
    return text


def _round_numbers(interviews):
    """``{interview_id: N}``: thứ tự vòng như drawer hồ sơ (bỏ lịch đã đổi giờ)."""
    if not interviews:
        return {}
    rows = (
        InterviewAppointment.objects.filter(
            application_id__in={item.application_id for item in interviews}
        )
        .exclude(status=Status.SUPERSEDED)
        .order_by('starts_at', 'pk')
        .values_list('pk', 'application_id')
    )
    numbers, seen = {}, defaultdict(int)
    for pk, application_id in rows:
        seen[application_id] += 1
        numbers[pk] = seen[application_id]
    return numbers


def _round_label(interview, numbers):
    number = numbers.get(interview.pk)
    base = _('Vòng %(number)s') % {'number': number} if number else _('Phỏng vấn')
    return f'{base} · {interview.round_name}' if interview.round_name else base


def _summary_text(reviews, total):
    if not total and not reviews:
        return ''
    parts = [
        _('%(done)s/%(total)s đã chấm') % {'done': len(reviews), 'total': max(total, len(reviews))}
    ]
    for value, label in ApplicationReview.Recommendation.choices:
        count = sum(review.recommendation == value for review in reviews)
        if count:
            parts.append(f'{count} {label}')
    ratings = [review.rating for review in reviews if review.rating]
    if ratings:
        parts.append(f'★{sum(ratings) / len(ratings):.1f}'.replace('.', ','))
    return ' · '.join(parts)


def _reviewer_line(name, review):
    if not review:
        return _('• %(name)s: Chưa chấm') % {'name': name}
    verdict = review.get_recommendation_display()
    stars = f' ({review.rating}/5)' if review.rating else ''
    return f'• {name}: {verdict}{stars}'


def _reviewer_lines(members, links, reviews):
    member_reviews = {
        review.author_id: review
        for review in reviews
        if review.source == ApplicationReview.Source.MEMBER
    }
    lines = [_reviewer_line(_name(member), member_reviews.get(member.pk)) for member, _ in members]
    for link in links:
        lines.append(_reviewer_line(link.reviewer_name, getattr(link, 'review', None)))
    for review in reviews:
        if review.source == ApplicationReview.Source.PROXY:
            lines.append(_reviewer_line(review.reviewer_name, review))
    return lines


def _overlapping(items):
    """Đánh dấu các buổi chồng giờ nhau trong cùng tờ lịch (bản cho một người chấm)."""
    ordered = sorted(items, key=lambda item: item['_start'])
    for index, item in enumerate(ordered):
        for other in ordered[index + 1 :]:
            if other['_start'] >= item['_end']:
                break
            item['conflict'] = other['conflict'] = True


def _meta_lookup(meta):
    return {str(key): str(value) for key, value in (meta or ())}


def prepare_interview_schedule(
    user,
    interviews,
    *,
    reviewer_email='',
    company_name='',
    period='',
    meta=(),
    now=None,
):
    """Dựng cấu trúc dữ liệu thuần JSON cho cả Excel 1 tab và PDF A4 (ADR-0045).

    Không ``reviewer_email``: bản điều phối (liên hệ ứng viên chỉ ở buổi người xuất phụ trách,
    tiến độ chấm). Có ``reviewer_email``: bản cho người chấm đó, gồm link (và QR) sẵn có của
    họ ở từng buổi, cờ trùng giờ; không liên hệ ứng viên, không điểm của người khác. Chỉ đọc,
    không tạo link.
    """
    now = now or timezone.now()
    reviewer_email = (reviewer_email or '').strip().lower()
    is_operations = not reviewer_email
    reviewer_name = ''
    interviews = list(interviews)
    numbers = _round_numbers(interviews)

    reviews_by_round = defaultdict(list)
    links_by_round = defaultdict(list)
    if interviews:
        for review in ApplicationReview.objects.filter(interview__in=interviews).select_related(
            'author', 'link'
        ):
            reviews_by_round[review.interview_id].append(review)
        for link in (
            active_review_links(interview__in=interviews)
            .select_related('review')
            .order_by('created_at', 'pk')
        ):
            links_by_round[link.interview_id].append(link)

    grouped = defaultdict(list)
    for index, interview in enumerate(interviews, start=1):
        members = interview.round_members()
        access = next(
            (role for member, role in members if member.pk == user.pk), InterviewAccess.COMPANY
        )
        organizer = access == InterviewAccess.ORGANIZER
        sees_reviews = access in (InterviewAccess.ORGANIZER, InterviewAccess.COMPANY)
        application = interview.application
        candidate = interview.conversation.candidate
        start = vietnam_now(interview.starts_at)
        end = vietnam_now(interview.ends_at)
        reviews = reviews_by_round[interview.pk]
        links = links_by_round[interview.pk]

        own_link = next((link for link in links if link.email == reviewer_email), None)
        if own_link is not None:
            reviewer_name = reviewer_name or own_link.reviewer_name
        reviewer_url = link_url(own_link) if own_link is not None and own_link.token_nonce else ''

        contact = ''
        if is_operations and organizer:
            contact = ' · '.join(
                filter(
                    None,
                    (application.contact_phone, application.contact_email or candidate.email),
                )
            )

        status_code = str(interview.display_status(now))
        status_label = str(DISPLAY_LABELS.get(status_code, ''))
        status_alert = status_label if status_code not in ('confirmed', 'ongoing', 'done') else ''
        session_part = (
            str(_('Ca sáng'))
            if start.hour < 12
            else (str(_('Ca chiều')) if start.hour < 18 else str(_('Buổi tối')))
        )
        place = interview.meeting_url if interview.mode == 'online' else (interview.location or '')
        organizer_person = _person(interview.conversation.job.posted_by)

        grouped[start.date()].append(
            {
                'index': index,
                'is_morning': start.hour < 12,
                'time_range': f'{start:%H:%M} – {end:%H:%M}',
                'duration_text': _('%(minutes)s phút') % {'minutes': interview.duration_minutes},
                'session_part': session_part,
                'status_code': status_code,
                'status_label': status_label,
                'status_alert': status_alert,
                'candidate_name': candidate.full_name or str(_('Ứng viên')),
                'job_title': interview.conversation.job.title,
                'round_label': _round_label(interview, numbers),
                'cv_title': (application.submitted_cv_title or '').strip(),
                'contact': contact,
                'mode': interview.mode,
                'mode_label': str(MODE_LABELS.get(interview.mode, interview.mode)),
                'place': place,
                'place_display': _short_url(place) if interview.mode == 'online' else place,
                'meeting_url': interview.meeting_url if interview.mode == 'online' else '',
                'organizer_text': organizer_person,
                'internal_note': (interview.internal_note or '').strip(),
                'candidate_message': (interview.note or '').strip() if is_operations else '',
                'candidate_note': (interview.candidate_note or '').strip()
                if (is_operations and organizer)
                else '',
                'link_url': reviewer_url,
                'link_short': _short_url(reviewer_url),
                'conflict': False,
                '_start': interview.starts_at,
                '_end': interview.ends_at,
                'review_summary': _summary_text(reviews, len(members) + len(links))
                if (is_operations and sees_reviews)
                else '',
                'reviewer_lines': _reviewer_lines(members, links, reviews)
                if (is_operations and sees_reviews)
                else [],
            }
        )

    if not is_operations:
        _overlapping([item for items in grouped.values() for item in items])
    days = []
    for day_date in sorted(grouped):
        day_items = grouped[day_date]
        for item in day_items:
            item.pop('_start')
            item.pop('_end')
        morning = sum(1 for item in day_items if item['is_morning'])
        afternoon = len(day_items) - morning
        weekday = str(WEEKDAYS[day_date.weekday()])
        heading = f'{weekday}, {day_date:%d/%m/%Y}'
        summary = _('%(total)s buổi (Sáng: %(morning)s · Chiều: %(afternoon)s)') % {
            'total': len(day_items),
            'morning': morning,
            'afternoon': afternoon,
        }
        days.append(
            {
                'date_str': f'{day_date:%d/%m/%Y}',
                'heading': heading,
                'summary': summary,
                'banner': f'{heading}  —  {summary}',
                'count': len(day_items),
                'items': day_items,
            }
        )

    legacy_meta = _meta_lookup(meta)
    site = brand_site()
    exported_at = exported_at_text(now)
    recipient_label = f'{reviewer_name} ({reviewer_email})' if reviewer_name else reviewer_email
    resolved_company = (
        company_name or legacy_meta.get(str(_('Đơn vị')), '') or str(_('Nhà tuyển dụng trên ProCV'))
    )
    resolved_period = period or legacy_meta.get(str(_('Thời gian')), '')
    exported_by = (user.full_name or '').strip() or user.email

    if is_operations:
        title = str(_('Lịch điều phối & tổng hợp phỏng vấn'))
        purpose_label = str(_('Điều phối / Tổng hợp HR'))
        note = str(
            _('Dữ liệu xuất tự động từ %(brand)s (%(site)s) lúc %(time)s.')
            % {'brand': BRAND, 'site': site, 'time': exported_at}
        )
    else:
        title = str(_('Lịch phỏng vấn của người chấm'))
        purpose_label = str(_('Bàn giao người chấm'))
        note = str(
            _(
                'Link mở CV & chấm điểm là link cá nhân: người nhận xem hồ sơ và gửi phiếu từ lúc '
                'buổi bắt đầu. Không chuyển tiếp link cho người khác.'
            )
        )

    return {
        'purpose': 'operations' if is_operations else 'briefing',
        'purpose_label': purpose_label,
        'sheet_name': str(_('Lịch phỏng vấn')),
        'title': title,
        'site': site,
        'tagline': str(_('Nền tảng tuyển dụng ứng dụng AI')),
        'company_name': resolved_company,
        'period': resolved_period,
        'exported_by': exported_by,
        'exported_at': exported_at,
        'recipient_label': recipient_label,
        'has_recipient': bool(recipient_label),
        'total_count': len(interviews),
        'days_count': len(days),
        'scale_summary': _('%(interviews)s buổi · %(days)s ngày')
        % {'interviews': len(interviews), 'days': len(days)},
        'days': days,
        'conflicts': sum(1 for day in days for item in day['items'] if item['conflict']),
        'note': note,
    }


def _sheet_name(name):
    cleaned = ''.join('-' if char in '[]:*?/\\' else char for char in str(name)).strip() or BRAND
    return cleaned[:31]


def _place_logo(ws):
    if not LOGO_PATH.exists():
        ws['A1'] = BRAND
        return
    from openpyxl.drawing.image import Image

    logo = Image(str(LOGO_PATH))
    ratio = LOGO_HEIGHT_PX / logo.height
    logo.height = LOGO_HEIGHT_PX
    logo.width = round(logo.width * ratio)
    ws.add_image(logo, 'A1')


def _rich_meta(label, value):
    from openpyxl.cell.rich_text import CellRichText, TextBlock
    from openpyxl.cell.text import InlineFont

    return CellRichText(
        TextBlock(InlineFont(b=True, color='374151', sz=10), f'{label}: '),
        TextBlock(InlineFont(color='111827', sz=10), str(value)),
    )


def _set_rich_lines(cell, lines, *, hyperlink=''):
    """Ghi nhiều dòng phân cấp đậm/nhạt vào một ô Excel, chống công thức độc hại."""
    from openpyxl.cell.rich_text import CellRichText, TextBlock
    from openpyxl.cell.text import InlineFont
    from openpyxl.styles import Font

    present = [(text.strip(), style) for text, style in lines if text and text.strip()]
    if not present:
        cell.value = None
        return ''

    plain = '\n'.join(text for text, _style in present)
    if hyperlink and hyperlink.startswith(('https://', 'http://')):
        cell.value = plain
        cell.data_type = 's'
        cell.hyperlink = hyperlink
        cell.font = Font(size=9.5, color=LINK_COLOR, underline='single')
        if plain.startswith(FORMULA_START):
            cell.quotePrefix = True
        return plain

    fonts = {
        'bold': InlineFont(b=True, color=INK_PRIMARY, sz=10),
        'normal': InlineFont(color='1F2937', sz=9.5),
        'muted': InlineFont(color='4B5563', sz=9),
        'warn': InlineFont(b=True, i=True, color=INK_SECONDARY, sz=9),
    }
    blocks = []
    for idx, (text, style) in enumerate(present):
        prefix = '\n' if idx else ''
        blocks.append(TextBlock(fonts.get(style, fonts['normal']), f'{prefix}{text}'))
    cell.value = CellRichText(*blocks)
    if plain.startswith(FORMULA_START):
        cell.quotePrefix = True
    return plain


def _excel_slot_cells(item, is_operations):
    """6 ô của một buổi phỏng vấn trên trang tính A4 Ngang."""
    if is_operations:
        col1 = (
            [
                (item['time_range'], 'bold'),
                (item['duration_text'], 'muted'),
                (item['status_label'], 'warn' if item['status_alert'] else 'muted'),
            ],
            '',
        )
        col2 = (
            [
                (item['candidate_name'], 'bold'),
                (f'{item["job_title"]} · {item["round_label"]}', 'normal'),
                (item['contact'], 'muted'),
            ],
            '',
        )
    else:
        col1 = (
            [
                (item['time_range'], 'bold'),
                (f'{item["duration_text"]} · {item["session_part"]}', 'muted'),
                (f'[{item["status_alert"]}]' if item['status_alert'] else '', 'warn'),
                (str(_('Trùng giờ')) if item['conflict'] else '', 'warn'),
            ],
            '',
        )
        cv_suffix = f' ({item["cv_title"]})' if item['cv_title'] else ''
        col2 = (
            [
                (item['candidate_name'], 'bold'),
                (item['job_title'], 'normal'),
                (f'{item["round_label"]}{cv_suffix}', 'muted'),
            ],
            '',
        )

    col3 = (
        [
            (item['mode_label'], 'bold'),
            (item['place_display'] or str(_('Chưa cập nhật địa điểm')), 'normal'),
        ],
        item['meeting_url'],
    )

    people_lines = []
    if item['organizer_text']:
        people_lines.append((f'{_("ĐP")}: {item["organizer_text"]}', 'muted'))
    col4 = (people_lines, '')

    if is_operations:
        notes = []
        if item['internal_note']:
            notes.append((item['internal_note'], 'normal'))
        if item['candidate_message']:
            notes.append((f'{_("Gửi ứng viên")}: {item["candidate_message"]}', 'muted'))
        if item['candidate_note']:
            notes.append((f'{_("Ứng viên nhắn")}: {item["candidate_note"]}', 'muted'))
        col5 = (notes, '')

        reviews = []
        if item['review_summary']:
            reviews.append((item['review_summary'], 'bold'))
        for line in item['reviewer_lines']:
            reviews.append((line, 'muted'))
        col6 = (reviews, '')
    else:
        prep = []
        if item['internal_note']:
            prep.append((item['internal_note'], 'normal'))
        if item['link_short']:
            prep.append((f'{_("Mở CV & chấm")}: {item["link_short"]}', 'normal'))
        col5 = (prep, item['link_url'])
        col6 = ([], '')

    return [col1, col2, col3, col4, col5, col6]


def _estimate_row_height(texts, widths, *, min_height):
    max_lines = 1
    for text, width in zip(texts, widths, strict=True):
        if not text:
            continue
        usable = max(10, int(width) - 3)
        wrapped = sum(max(1, math.ceil(len(line) / usable)) for line in text.split('\n'))
        max_lines = max(max_lines, wrapped)
    return max(min_height, round(max_lines * 14.5 + 10, 1))


def build_interview_schedule_xlsx(document):
    """Tạo tệp .xlsx 1 trang tính nhóm theo Thứ/Ngày, tối ưu in vừa khổ giấy A4 Ngang."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter
    from openpyxl.worksheet.properties import PageSetupProperties

    is_operations = document['purpose'] == 'operations'
    has_recipient = document['has_recipient']
    if is_operations:
        headers = [
            _('Giờ & Trạng thái'),
            _('Ứng viên & Liên hệ'),
            _('Hình thức & Địa điểm'),
            _('Hội đồng & Điều phối'),
            _('Ghi chú & Phản hồi'),
            _('Tiến độ & Đánh giá'),
        ]
        widths = [17, 30, 24, 24, 24, 29]
        min_row_height = 38
    else:
        headers = [
            _('Khung giờ'),
            _('Ứng viên & Vị trí'),
            _('Hình thức & Địa điểm'),
            _('Hội đồng & Điều phối'),
            _('Lưu ý & Hồ sơ chấm') if has_recipient else _('Lưu ý chuẩn bị'),
            _('Ghi chú / Đánh giá nhanh'),
        ]
        widths = [16, 29, 24, 23, 26, 28] if has_recipient else [16, 30, 24, 23, 21, 32]
        min_row_height = 50

    workbook = Workbook()
    ws = workbook.active
    ws.title = _sheet_name(document['sheet_name'])
    ws.sheet_view.showGridLines = False

    count = len(headers)
    last_col = get_column_letter(count)
    for index, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(index)].width = width

    thin = Side(style='thin', color=BORDER)
    top_bar = Side(style='medium', color=INK_PRIMARY)
    cell_border = Border(left=thin, right=thin, top=thin, bottom=thin)

    # Dải nhận diện thương hiệu gọn (dòng 1–3).
    ws.row_dimensions[1].height = 28
    ws.row_dimensions[2].height = 14
    _place_logo(ws)
    for row_idx, text, font in (
        (1, document['site'], Font(size=10.5, bold=True, color=INK_PRIMARY)),
        (2, document['tagline'], Font(size=8.5, color=MUTED)),
    ):
        ws.merge_cells(start_row=row_idx, start_column=4, end_row=row_idx, end_column=count)
        cell = ws.cell(row=row_idx, column=4, value=text)
        cell.font = font
        cell.alignment = Alignment(horizontal='right', vertical='center')
    for col_idx in range(1, count + 1):
        ws.cell(row=3, column=col_idx).border = Border(bottom=top_bar)
    ws.row_dimensions[3].height = 4

    # Tiêu đề lớn & khối thông tin chia 2 cột đối xứng (tiết kiệm chiều dọc trang A4).
    ws.merge_cells(f'A4:{last_col}4')
    title_cell = ws['A4']
    title_cell.value = document['title']
    title_cell.font = Font(size=15, bold=True, color='111827')
    title_cell.alignment = Alignment(vertical='center')
    ws.row_dimensions[4].height = 25

    left_meta = [
        (_('Đơn vị'), document['company_name']),
        (_('Khoảng ngày'), document['period'] or '—'),
    ]
    if document['recipient_label']:
        left_meta.append((_('Người nhận'), document['recipient_label']))
    else:
        left_meta.append((_('Mục đích'), document['purpose_label']))

    right_meta = [
        (_('Quy mô'), document['scale_summary']),
        (_('Người xuất'), document['exported_by']),
        (_('Xuất lúc'), document['exported_at']),
    ]

    row = 5
    for (l_label, l_val), (r_label, r_val) in zip(left_meta, right_meta, strict=True):
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=3)
        ws.merge_cells(start_row=row, start_column=4, end_row=row, end_column=count)
        c_left = ws.cell(row=row, column=1, value=_rich_meta(l_label, l_val))
        c_right = ws.cell(row=row, column=4, value=_rich_meta(r_label, r_val))
        c_left.alignment = Alignment(vertical='center')
        c_right.alignment = Alignment(vertical='center')
        ws.row_dimensions[row].height = 17
        row += 1

    header_row = row + 1
    ws.row_dimensions[row].height = 5
    header_fill = PatternFill('solid', fgColor=HEADER_BG)
    header_bottom = Side(style='medium', color='9CA3AF')
    for col_idx, label in enumerate(headers, start=1):
        cell = ws.cell(row=header_row, column=col_idx, value=str(label))
        cell.font = Font(size=9.5, bold=True, color=INK_PRIMARY)
        cell.fill = header_fill
        cell.border = Border(left=thin, right=thin, top=thin, bottom=header_bottom)
        cell.alignment = Alignment(horizontal='left', vertical='center', wrap_text=True)
    ws.row_dimensions[header_row].height = 26

    day_fill = PatternFill('solid', fgColor=DAY_BANNER_BG)
    day_accent = Side(style='medium', color=INK_SECONDARY)
    current_row = header_row + 1

    if not document['days']:
        ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=count)
        empty = ws.cell(
            row=current_row,
            column=1,
            value=str(_('Không có lịch phỏng vấn phù hợp trong khoảng thời gian đã chọn.')),
        )
        empty.font = Font(size=10, italic=True, color=MUTED)
        empty.alignment = Alignment(horizontal='center', vertical='center')
        for col_idx in range(1, count + 1):
            ws.cell(row=current_row, column=col_idx).border = cell_border
        ws.row_dimensions[current_row].height = 32
        last_data_row = current_row
    else:
        for day in document['days']:
            ws.merge_cells(
                start_row=current_row, start_column=1, end_row=current_row, end_column=count
            )
            banner = ws.cell(row=current_row, column=1, value=day['banner'])
            banner.font = Font(size=10, bold=True, color=INK_PRIMARY)
            banner.alignment = Alignment(horizontal='left', vertical='center')
            for col_idx in range(1, count + 1):
                b_cell = ws.cell(row=current_row, column=col_idx)
                b_cell.fill = day_fill
                b_cell.border = Border(
                    left=day_accent if col_idx == 1 else thin,
                    right=thin,
                    top=thin,
                    bottom=Side(style='thin', color='9CA3AF'),
                )
            ws.row_dimensions[current_row].height = 23
            current_row += 1

            for item in day['items']:
                cells = _excel_slot_cells(item, is_operations)
                plains = []
                for col_idx, (lines, href) in enumerate(cells, start=1):
                    cell = ws.cell(row=current_row, column=col_idx)
                    plain = _set_rich_lines(cell, lines, hyperlink=href)
                    plains.append(plain)
                    cell.border = cell_border
                    cell.alignment = Alignment(horizontal='left', vertical='top', wrap_text=True)
                ws.row_dimensions[current_row].height = _estimate_row_height(
                    plains, widths, min_height=min_row_height
                )
                current_row += 1
        last_data_row = current_row - 1

    ws.freeze_panes = f'A{header_row + 1}'

    note_row = last_data_row + 2
    ws.row_dimensions[last_data_row + 1].height = 6
    ws.merge_cells(start_row=note_row, start_column=1, end_row=note_row, end_column=count)
    note_cell = ws.cell(row=note_row, column=1, value=document['note'])
    note_cell.font = Font(italic=True, size=9, color=MUTED)
    note_cell.alignment = Alignment(wrap_text=True, vertical='top')
    ws.row_dimensions[note_row].height = 24

    # Thiết lập in chuẩn cứng A4 Ngang (Landscape), lặp tiêu đề cột qua từng trang.
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.orientation = 'landscape'
    ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.print_title_rows = f'{header_row}:{header_row}'
    ws.print_area = f'A1:{last_col}{note_row}'
    ws.print_options.horizontalCentered = True
    ws.page_margins.left = ws.page_margins.right = 0.35
    ws.page_margins.top = 0.45
    ws.page_margins.bottom = 0.5
    ws.oddFooter.left.text = f'{BRAND} · {document["site"]}'
    ws.oddFooter.left.size = 8
    ws.oddFooter.center.text = document['title'][:80]
    ws.oddFooter.center.size = 8
    ws.oddFooter.right.text = _('Trang &P/&N')
    ws.oddFooter.right.size = 8

    workbook.properties.creator = f'{BRAND} · {document["site"]}'
    workbook.properties.title = document['title']
    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def _logo_data_url():
    if not LOGO_PATH.exists():
        return ''
    encoded = base64.b64encode(LOGO_PATH.read_bytes()).decode('ascii')
    return f'data:image/png;base64,{encoded}'


def build_interview_schedule_html(document):
    """Dựng HTML tự chứa (kèm mã QR SVG nội tuyến) dùng cho Chromium in PDF A4 Ngang."""
    enriched_days = []
    for day in document['days']:
        items = [
            {
                **item,
                'qr_svg': inline_qr_svg(item['link_url'], size_px=42) if item['link_url'] else '',
            }
            for item in day['items']
        ]
        enriched_days.append({**day, 'items': items})

    return render_to_string(
        'messaging/interview_schedule_pdf.html',
        {
            **document,
            'is_operations': document['purpose'] == 'operations',
            'days': enriched_days,
            'logo_data_url': _logo_data_url(),
            'brand': BRAND,
        },
    )


def build_interview_schedule_pdf(document):
    """Render PDF A4 Ngang từ ``document`` qua Chromium headless."""
    html = build_interview_schedule_html(document)
    try:
        return render_html_pdf(html)
    except PdfRenderingError as error:
        raise ValidationError(
            {'detail': _('Chưa tạo được tệp PDF, hãy thử lại sau ít phút.')}
        ) from error


def build_interview_schedule(
    user,
    interviews,
    *,
    reviewer_email='',
    meta=(),
    company_name='',
    period='',
    now=None,
):
    """Tạo tệp .xlsx của các buổi ``interviews`` (đã lọc theo quyền xem của ``user``)."""
    document = prepare_interview_schedule(
        user,
        interviews,
        reviewer_email=reviewer_email,
        company_name=company_name,
        period=period,
        meta=meta,
        now=now,
    )
    return build_interview_schedule_xlsx(document)
