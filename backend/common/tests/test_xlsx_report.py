from datetime import UTC, date, datetime
from io import BytesIO

from django.test import SimpleTestCase
from openpyxl import load_workbook

from common.files.qr_svg import inline_qr_svg
from common.files.xlsx_report import DATETIME, INT, MONEY, Column, Sheet, build_report_xlsx


def _workbook(**sheet):
    defaults = {
        'name': 'Tin tuyển dụng',
        'title': 'Danh sách tin tuyển dụng',
        'columns': [
            Column('Tin'),
            Column('Hồ sơ', INT),
            Column('Chi phí', MONEY),
            Column('Tạo lúc', DATETIME),
        ],
        'rows': [
            ['Kế toán', 3, 1250000, '2026-12-04T01:30:00Z'],
            ['=HYPERLINK("x")', 0, None, None],
        ],
        'meta': [('Đơn vị', 'Công ty ACME'), ('Thời gian xuất', '08:30, 04/12/2026')],
    }
    return load_workbook(BytesIO(build_report_xlsx([Sheet(**{**defaults, **sheet})])))


def _header_row(sheet):
    return next(row[0].row for row in sheet.iter_rows() if row[0].value == 'STT')


class ReportWorkbookTests(SimpleTestCase):
    def test_sheet_has_brand_block_title_meta_and_logo(self):
        sheet = _workbook().active

        self.assertEqual(sheet.title, 'Tin tuyển dụng')
        self.assertEqual(sheet['A5'].value, 'Danh sách tin tuyển dụng')
        self.assertEqual(str(sheet['A6'].value), 'Đơn vị: Công ty ACME')
        self.assertEqual(len(sheet._images), 1)
        self.assertIn('procv.site', [cell.value for cell in sheet[1]])

    def test_table_keeps_numbers_dates_and_vietnam_time(self):
        sheet = _workbook().active
        header = _header_row(sheet)
        first = [cell for cell in sheet[header + 1]]

        self.assertEqual(
            [cell.value for cell in sheet[header]], ['STT', 'Tin', 'Hồ sơ', 'Chi phí', 'Tạo lúc']
        )
        self.assertEqual(first[0].value, 1)
        self.assertEqual(first[2].value, 3)
        self.assertEqual(first[3].number_format, '#,##0" ₫"')
        self.assertEqual(first[4].value, datetime(2026, 12, 4, 8, 30))
        self.assertEqual(first[4].number_format, 'dd/mm/yyyy hh:mm')

    def test_text_that_looks_like_a_formula_stays_text(self):
        sheet = _workbook().active
        cell = sheet.cell(row=_header_row(sheet) + 2, column=2)

        self.assertEqual(cell.value, '=HYPERLINK("x")')
        self.assertEqual(cell.data_type, 's')

    def test_print_setup_fits_a4_width_and_repeats_the_header(self):
        sheet = _workbook().active
        header = _header_row(sheet)

        self.assertEqual(str(sheet.page_setup.paperSize), sheet.PAPERSIZE_A4)
        self.assertEqual(sheet.page_setup.fitToWidth, 1)
        self.assertTrue(sheet.sheet_properties.pageSetUpPr.fitToPage)
        self.assertEqual(sheet.print_title_rows, f'${header}:${header}')
        self.assertEqual(sheet.freeze_panes, f'B{header + 1}')
        self.assertIn('&P', sheet.oddFooter.right.text)

    def test_empty_table_says_so_and_dates_accept_date_objects(self):
        sheet = _workbook(columns=[Column('Ngày', 'date')], rows=[]).active
        self.assertIn('Không có dữ liệu.', [cell.value for cell in sheet['A']])

        sheet = _workbook(columns=[Column('Ngày', 'date')], rows=[[date(2026, 12, 4)]]).active
        self.assertEqual(
            sheet.cell(row=_header_row(sheet) + 1, column=2).value, datetime(2026, 12, 4)
        )

    def test_aware_datetime_objects_are_converted_too(self):
        moment = datetime(2026, 12, 4, 17, 0, tzinfo=UTC)
        sheet = _workbook(columns=[Column('Lúc', DATETIME)], rows=[[moment]]).active
        self.assertEqual(
            sheet.cell(row=_header_row(sheet) + 1, column=2).value, datetime(2026, 12, 5, 0, 0)
        )

    def test_inline_qr_svg_is_self_contained_and_handles_blank_input(self):
        self.assertEqual(inline_qr_svg(''), '')
        svg = inline_qr_svg('https://tuyendung.procv.site/d/Ab3x9Kp2Qm7Z', size_px=42)
        self.assertTrue(svg.startswith('<svg width="42" height="42"'))
        self.assertIn('viewBox=', svg)
        self.assertNotIn('http://', svg)
        self.assertNotIn('<?xml', svg)
