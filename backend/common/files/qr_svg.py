"""Sinh mã QR dạng SVG nội tuyến tự chứa (không gọi mạng ngoài) cho tài liệu in PDF."""

from io import BytesIO


def inline_qr_svg(text: str, *, size_px: int = 44) -> str:
    """Chuỗi ``<svg ...>`` gọn có ``viewBox`` của ``text``, hoặc ``''`` khi rỗng."""
    value = (text or '').strip()
    if not value:
        return ''
    import segno

    qr = segno.make(value, micro=False)
    buffer = BytesIO()
    qr.save(
        buffer,
        kind='svg',
        xmldecl=False,
        svgns=False,
        omitsize=True,
        border=1,
        dark='#111827',
    )
    svg = buffer.getvalue().decode('utf-8').strip()
    return svg.replace('<svg ', f'<svg width="{size_px}" height="{size_px}" aria-hidden="true" ', 1)
