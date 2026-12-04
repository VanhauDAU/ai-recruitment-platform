"""Tệp Excel có nhận diện ProCV, dùng chung cho mọi nút "Xuất Excel".

Mỗi trang tính gồm: logo + tên miền, tiêu đề báo cáo, khối thông tin (đơn vị,
thời gian xuất, người xuất, số dòng…), bảng có tiêu đề cột màu thương hiệu,
viền, dòng xen màu, định dạng số/ngày đúng kiểu, lọc cột, cố định tiêu đề, và
thiết lập in sẵn: A4, vừa một trang ngang, lặp tiêu đề cột, chân trang có số
trang. Ô chữ luôn ghi là chữ (không bao giờ thành công thức).
"""

from dataclasses import dataclass, field
from datetime import date, datetime
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit

from django.conf import settings
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from django.utils.translation import gettext as _

from common.vietnam_time import VIETNAM_TZ, vietnam_now

BRAND = 'ProCV'
BRAND_COLOR = '00B14F'
BRAND_DARK = '0F5132'
HEADER_TEXT = 'FFFFFF'
ZEBRA = 'F2FBF6'
BORDER = 'D1D5DB'
MUTED = '6B7280'
LOGO_PATH = Path(__file__).with_name('assets') / 'procv-logo.png'
LOGO_HEIGHT_PX = 40

TEXT, INT, NUMBER, PERCENT, MONEY, DATE, DATETIME, LINK = (
    'text',
    'int',
    'number',
    'percent',
    'money',
    'date',
    'datetime',
    'link',
)
KINDS = (TEXT, INT, NUMBER, PERCENT, MONEY, DATE, DATETIME, LINK)
LINK_COLOR = '0563C1'
NUMBER_FORMATS = {
    INT: '#,##0',
    NUMBER: '#,##0.##',
    PERCENT: '0.0"%"',
    MONEY: '#,##0" ₫"',
    DATE: 'dd/mm/yyyy',
    DATETIME: 'dd/mm/yyyy hh:mm',
}
NUMERIC_KINDS = {INT, NUMBER, PERCENT, MONEY}
# Bề rộng cột (đơn vị ký tự Excel): chữ dài thì xuống dòng thay vì kéo cột.
MIN_WIDTH, MAX_WIDTH = 8, 48
FIXED_WIDTHS = {DATE: 12, DATETIME: 17, LINK: 36}
# Tổng bề rộng tối thiểu để khối logo/tiêu đề không bị bó khi bảng ít cột.
MIN_TABLE_WIDTH = 72
LANDSCAPE_FROM_WIDTH = 110
FORMULA_START = ('=', '+', '-', '@', '\t', '\r')


@dataclass
class Column:
    label: str
    kind: str = TEXT


@dataclass
class Sheet:
    name: str
    title: str
    columns: list
    rows: list
    meta: list = field(default_factory=list)
    note: str = ''


def brand_site():
    """Tên miền ghi trên tệp: host của FRONTEND_URL; khi chạy local thì ghi tên miền thật."""
    host = urlsplit(settings.FRONTEND_URL).hostname or ''
    return 'procv.site' if host in {'', 'localhost', '127.0.0.1'} else host


def exported_at_text(moment=None):
    """Giờ Việt Nam (máy chủ chạy UTC): "18:30, 04/12/2026"."""
    return vietnam_now(moment).strftime('%H:%M, %d/%m/%Y')


def build_report_xlsx(sheets):
    from openpyxl import Workbook

    workbook = Workbook()
    workbook.remove(workbook.active)
    for sheet in sheets:
        _write_sheet(workbook.create_sheet(_sheet_name(sheet.name)), sheet)
    workbook.properties.creator = f'{BRAND} · {brand_site()}'
    workbook.properties.title = sheets[0].title if sheets else BRAND
    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def _sheet_name(name):
    cleaned = ''.join('-' if char in '[]:*?/\\' else char for char in str(name)).strip() or BRAND
    return cleaned[:31]


def _write_sheet(ws, sheet):
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter
    from openpyxl.worksheet.properties import PageSetupProperties

    columns = [Column(_('STT'), INT), *sheet.columns]
    count = len(columns)
    last = get_column_letter(count)
    widths = _column_widths(columns, sheet.rows)
    for index, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(index)].width = width
    ws.sheet_view.showGridLines = False
    thin = Side(style='thin', color=BORDER)
    site = brand_site()

    # Dải nhận diện: logo bên trái, tên miền + mô tả bên phải, gạch chân màu thương hiệu.
    ws.row_dimensions[1].height = 34
    ws.row_dimensions[2].height = 16
    _place_logo(ws)
    right = max(2, count - max(1, count // 2) + 1)
    for row, text, font in (
        (1, site, Font(size=12, bold=True, color=BRAND_DARK)),
        (2, _('Nền tảng tuyển dụng ứng dụng AI'), Font(size=9, color=MUTED)),
    ):
        ws.merge_cells(start_row=row, start_column=right, end_row=row, end_column=count)
        cell = ws.cell(row=row, column=right, value=text)
        cell.font = font
        cell.alignment = Alignment(horizontal='right', vertical='center')
    for col in range(1, count + 1):
        ws.cell(row=3, column=col).border = Border(bottom=Side(style='medium', color=BRAND_COLOR))
    ws.row_dimensions[3].height = 6

    ws.merge_cells(f'A5:{last}5')
    title = ws['A5']
    title.value = sheet.title
    title.font = Font(size=16, bold=True, color='111827')
    title.alignment = Alignment(vertical='center', wrap_text=True)
    ws.row_dimensions[5].height = 26

    row = 6
    for label, value in sheet.meta:
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=count)
        cell = ws.cell(row=row, column=1, value=_rich_meta(label, value))
        cell.alignment = Alignment(vertical='center')
        row += 1

    header_row = row + 1
    header_fill = PatternFill('solid', fgColor=BRAND_COLOR)
    for col, column in enumerate(columns, start=1):
        cell = ws.cell(row=header_row, column=col, value=column.label)
        cell.font = Font(bold=True, color=HEADER_TEXT)
        cell.fill = header_fill
        cell.border = Border(left=thin, right=thin, top=thin, bottom=thin)
        cell.alignment = Alignment(
            horizontal='right'
            if column.kind in NUMERIC_KINDS
            else 'center'
            if col == 1
            else 'left',
            vertical='center',
            wrap_text=True,
        )
    ws.row_dimensions[header_row].height = 30

    zebra = PatternFill('solid', fgColor=ZEBRA)
    for offset, values in enumerate(sheet.rows):
        current = header_row + 1 + offset
        for col, (column, value) in enumerate(
            zip(columns, (offset + 1, *values), strict=True), start=1
        ):
            cell = ws.cell(row=current, column=col)
            _set_value(cell, column.kind, value)
            cell.border = Border(left=thin, right=thin, top=thin, bottom=thin)
            cell.alignment = Alignment(
                horizontal='right'
                if column.kind in NUMERIC_KINDS
                else 'center'
                if col == 1
                else 'left',
                vertical='top',
                wrap_text=column.kind == TEXT,
            )
            if column.kind in NUMBER_FORMATS:
                cell.number_format = NUMBER_FORMATS[column.kind]
            if offset % 2:
                cell.fill = zebra
            if col == 1:
                cell.font = Font(color=MUTED)
    last_row = header_row + len(sheet.rows)

    if not sheet.rows:
        last_row = header_row + 1
        ws.merge_cells(start_row=last_row, start_column=1, end_row=last_row, end_column=count)
        empty = ws.cell(row=last_row, column=1, value=_('Không có dữ liệu.'))
        empty.font = Font(italic=True, color=MUTED)
        empty.alignment = Alignment(horizontal='center')
    else:
        ws.auto_filter.ref = f'A{header_row}:{last}{last_row}'
    ws.freeze_panes = f'B{header_row + 1}'

    note_row = last_row + 2
    note = sheet.note or _('Dữ liệu được xuất tự động từ {brand} ({site}) lúc {time}.').format(
        brand=BRAND, site=site, time=exported_at_text()
    )
    ws.merge_cells(start_row=note_row, start_column=1, end_row=note_row, end_column=count)
    note_cell = ws.cell(row=note_row, column=1, value=note)
    note_cell.font = Font(italic=True, size=9, color=MUTED)
    note_cell.alignment = Alignment(wrap_text=True, vertical='top')
    ws.row_dimensions[note_row].height = 28

    # Thiết lập in: A4, vừa bề ngang một trang, lặp hàng tiêu đề cột ở mỗi trang.
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.orientation = 'landscape' if sum(widths) > LANDSCAPE_FROM_WIDTH else 'portrait'
    ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.print_title_rows = f'{header_row}:{header_row}'
    ws.print_area = f'A1:{last}{note_row}'
    ws.print_options.horizontalCentered = True
    ws.page_margins.left = ws.page_margins.right = 0.4
    ws.page_margins.top = 0.5
    ws.page_margins.bottom = 0.6
    ws.oddFooter.left.text = f'{BRAND} · {site}'
    ws.oddFooter.left.size = 8
    ws.oddFooter.center.text = sheet.title[:80]
    ws.oddFooter.center.size = 8
    ws.oddFooter.right.text = _('Trang &P/&N')
    ws.oddFooter.right.size = 8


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
        TextBlock(InlineFont(b=True, color='374151'), f'{label}: '),
        TextBlock(InlineFont(color='111827'), str(value)),
    )


def _set_value(cell, kind, value):
    if value is None or value == '':
        cell.value = None
        return
    if kind in NUMERIC_KINDS and isinstance(value, (int, float)) and not isinstance(value, bool):
        cell.value = value
        return
    if kind in (DATE, DATETIME):
        moment = _as_moment(value, kind)
        if moment is not None:
            cell.value = moment
            return
    text = _text(value)
    if kind == LINK and text.startswith(('https://', 'http://')):
        from openpyxl.styles import Font

        # Ô hiện chính URL (ngắn) và bấm được; in ra giấy vẫn đọc được link.
        cell.value = text
        cell.hyperlink = text
        cell.font = Font(color=LINK_COLOR, underline='single')
        return
    cell.value = text
    # openpyxl coi chuỗi bắt đầu bằng "=" là công thức: ép kiểu chữ cho mọi ô chữ.
    cell.data_type = 's'
    if text.startswith(FORMULA_START):
        cell.quotePrefix = True


def _as_moment(value, kind):
    if isinstance(value, datetime):
        moment = value
    elif isinstance(value, date):
        return value
    elif isinstance(value, str):
        moment = parse_datetime(value) if 'T' in value or ' ' in value else None
        if moment is None:
            return parse_date(value)
    else:
        return None
    if timezone.is_aware(moment):
        moment = moment.astimezone(VIETNAM_TZ).replace(tzinfo=None)
    return moment.date() if kind == DATE else moment


def _text(value):
    if isinstance(value, bool):
        return _('Có') if value else _('Không')
    if isinstance(value, (list, tuple)):
        return ' | '.join(str(item) for item in value if item not in (None, ''))
    return str(value)


def _column_widths(columns, rows):
    widths = []
    for index, column in enumerate(columns):
        if index == 0:
            widths.append(max(5, len(str(len(rows))) + 3))
            continue
        if column.kind in FIXED_WIDTHS:
            widths.append(max(FIXED_WIDTHS[column.kind], _longest_word(column.label) + 2))
            continue
        longest = max(
            [len(_text(row[index - 1])) for row in rows[:500] if row[index - 1] is not None] or [0]
        )
        if column.kind in NUMERIC_KINDS:
            longest += 3
        header = min(len(column.label), 24)
        widths.append(min(MAX_WIDTH, max(MIN_WIDTH, header + 2, longest + 2)))
    missing = MIN_TABLE_WIDTH - sum(widths)
    if missing > 0:
        text_columns = [i for i, column in enumerate(columns) if column.kind == TEXT] or [
            len(columns) - 1
        ]
        for i in text_columns:
            widths[i] += missing / len(text_columns)
    return widths


def _longest_word(text):
    return max((len(word) for word in str(text).split()), default=0)
