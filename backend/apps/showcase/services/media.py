"""Ảnh cho dữ liệu mô phỏng: logo vẽ bằng SVG, ảnh bìa/ảnh bài viết lấy từ kho ảnh stock.

Kho ảnh là danh sách ảnh Pexels (giấy phép Pexels: dùng miễn phí, kể cả thương mại, không
bắt buộc ghi nguồn) đã chọn tay theo nhóm ở ``assets/stock/manifest.json``. Repo chỉ giữ
mã ảnh; lần đầu một ảnh được dùng, bản 1600px được tải từ CDN Pexels rồi lưu vào kho công
khai (R2) dưới ``showcase/stock/``. Logo mỗi công ty lưu ``showcase/logos/``.
"""

import json
import logging
import math
import secrets
from functools import lru_cache
from pathlib import Path

from django.core.files.base import ContentFile

from common.http.safe_fetch import RemoteFetchError, fetch_public_file
from common.storage.r2 import public_media_storage

logger = logging.getLogger(__name__)

STOCK_MANIFEST = Path(__file__).resolve().parents[1] / 'assets' / 'stock' / 'manifest.json'
STOCK_PREFIX = 'showcase/stock'
STOCK_URL = (
    'https://images.pexels.com/photos/{id}/pexels-photo-{id}.jpeg?auto=compress&cs=tinysrgb&w=1600'
)
STOCK_MAX_BYTES = 3 * 1024 * 1024
LOGO_PREFIX = 'showcase/logos'

PALETTES = (
    ('#0F766E', '#14B8A6'),
    ('#1D4ED8', '#60A5FA'),
    ('#7C3AED', '#C4B5FD'),
    ('#BE123C', '#FB7185'),
    ('#C2410C', '#FDBA74'),
    ('#0369A1', '#38BDF8'),
    ('#15803D', '#86EFAC'),
    ('#334155', '#94A3B8'),
    ('#A16207', '#FDE047'),
    ('#9D174D', '#F9A8D4'),
    ('#1E3A8A', '#F59E0B'),
    ('#065F46', '#FCD34D'),
)


@lru_cache(maxsize=1)
def stock_manifest():
    """``{nhóm: [mã ảnh Pexels]}``."""
    groups = {}
    for item in json.loads(STOCK_MANIFEST.read_text(encoding='utf-8')):
        for group in item['groups']:
            groups.setdefault(group, []).append(item['pexels_id'])
    return groups


def stock_key(pexels_id):
    return f'{STOCK_PREFIX}/pexels-{pexels_id}.jpg'


def stock_image(rnd, *groups, avoid=()):
    """Khóa lưu trữ một ảnh thuộc ``groups``, ưu tiên ảnh chưa nằm trong ``avoid``.

    Trả '' khi nhóm không có ảnh hoặc CDN không tải được (bản ghi vẫn tạo, chỉ thiếu ảnh).
    """
    manifest = stock_manifest()
    ids = sorted({pexels_id for group in groups for pexels_id in manifest.get(group, [])})
    avoid = set(avoid)
    fresh = [pexels_id for pexels_id in ids if stock_key(pexels_id) not in avoid]
    if not (fresh or ids):
        return ''
    pexels_id = rnd.choice(fresh or ids)
    key = stock_key(pexels_id)
    storage = public_media_storage()
    if not storage.exists(key):
        try:
            data = fetch_public_file(STOCK_URL.format(id=pexels_id), max_size=STOCK_MAX_BYTES)
        except RemoteFetchError:
            logger.warning('showcase: không tải được ảnh Pexels %s', pexels_id)
            return ''
        storage.save(key, ContentFile(data))
    return key


def _mark(rnd, size, light):
    """Biểu tượng hình học đơn giản, căn giữa khung ``size``×``size``."""
    c = size / 2
    r = size * 0.28
    kind = rnd.randrange(6)
    if kind == 0:  # hai bán nguyệt lệch
        return (
            f'<path d="M{c - r} {c} a{r} {r} 0 0 1 {2 * r} 0z" fill="#fff"/>'
            f'<path d="M{c - r * 0.6} {c + r * 0.15} a{r * 0.6} {r * 0.6} 0 0 0 {1.2 * r} 0z" '
            f'fill="{light}"/>'
        )
    if kind == 1:  # ba thanh nghiêng
        bars = ''.join(
            f'<rect x="{c - r + i * r * 0.75}" y="{c - r}" width="{r * 0.45}" height="{2 * r}" '
            f'rx="{r * 0.22}" fill="{"#fff" if i != 1 else light}" '
            f'transform="rotate(18 {c} {c})"/>'
            for i in range(3)
        )
        return bars
    if kind == 2:  # vòng tròn hở + chấm
        return (
            f'<circle cx="{c}" cy="{c}" r="{r}" fill="none" stroke="#fff" '
            f'stroke-width="{r * 0.38}" stroke-dasharray="{math.pi * r * 1.5} {math.pi * r * 0.5}"/>'
            f'<circle cx="{c + r * 0.95}" cy="{c - r * 0.95}" r="{r * 0.26}" fill="{light}"/>'
        )
    if kind == 3:  # kim cương lồng
        return (
            f'<rect x="{c - r * 0.8}" y="{c - r * 0.8}" width="{r * 1.6}" height="{r * 1.6}" '
            f'rx="{r * 0.25}" fill="#fff" transform="rotate(45 {c} {c})"/>'
            f'<rect x="{c - r * 0.38}" y="{c - r * 0.38}" width="{r * 0.76}" height="{r * 0.76}" '
            f'rx="{r * 0.12}" fill="{light}" transform="rotate(45 {c} {c})"/>'
        )
    if kind == 4:  # tam giác + đường chân trời
        return (
            f'<path d="M{c} {c - r} L{c + r} {c + r * 0.75} L{c - r} {c + r * 0.75}z" fill="#fff"/>'
            f'<rect x="{c - r * 1.1}" y="{c + r * 0.95}" width="{r * 2.2}" height="{r * 0.28}" '
            f'rx="{r * 0.14}" fill="{light}"/>'
        )
    # lục giác
    points = ' '.join(
        f'{c + r * math.cos(math.radians(60 * i - 30)):.1f},{c + r * math.sin(math.radians(60 * i - 30)):.1f}'
        for i in range(6)
    )
    return f'<polygon points="{points}" fill="#fff"/><circle cx="{c}" cy="{c}" r="{r * 0.42}" fill="{light}"/>'


def logo_svg(rnd, brand):
    """Logo vuông 400×400: nền màu thương hiệu, biểu tượng hình học, chữ tên bên dưới."""
    dark, light = rnd.choice(PALETTES)
    size = 400
    mark = _mark(rnd, 240, light)
    word = brand.upper() if len(brand) <= 7 else brand
    font_size = 54 if len(word) <= 6 else 46
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
        f'viewBox="0 0 {size} {size}">'
        f'<rect width="{size}" height="{size}" rx="64" fill="{dark}"/>'
        f'<g transform="translate(80 40)">{mark}</g>'
        f'<text x="200" y="335" text-anchor="middle" fill="#fff" '
        f'font-family="Inter, Segoe UI, Helvetica, Arial, sans-serif" font-weight="700" '
        f'font-size="{font_size}" letter-spacing="2">{word}</text>'
        '</svg>'
    )


def save_logo(rnd, brand, slug):
    """Khóa có hậu tố ngẫu nhiên: dev và production dùng chung bucket, không ghi đè nhau."""
    key = f'{LOGO_PREFIX}/{slug}-{secrets.token_hex(4)}.svg'
    return public_media_storage().save(key, ContentFile(logo_svg(rnd, brand).encode('utf-8')))
