"""Ô CSV an toàn khi mở bằng Excel/Sheets (chống CSV/formula injection)."""


def safe_csv_cell(value):
    text = str(value if value is not None else '')
    return f"'{text}" if text.startswith(('=', '+', '-', '@', '\t', '\r')) else text
