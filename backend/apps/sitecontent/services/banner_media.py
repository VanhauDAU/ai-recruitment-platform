"""Upload ảnh banner (carousel trang chủ và các vị trí banner khác)."""

from django.conf import settings
from django.utils.translation import gettext as _
from rest_framework.exceptions import ValidationError

from common.files.images import UnsafeImage, open_bounded_image
from common.storage.media import save_image_upload, validate_image_upload

from ..models import Banner

BANNER_DIRECTORY = 'site/banners'
BANNER_MAX_SIDE = 2400
# Trang quản trị đã nén ảnh và cắt về đúng khung trước khi gửi (slide ảnh trang chủ
# 1600×600, Bảng tin NTD 1400×600); server vẫn mã hóa lại và thu nhỏ về BANNER_MAX_SIDE.
# Vì vậy trần dung lượng là trần chung của ảnh tải lên (IMAGE_UPLOAD_MAX_SIZE) và mức sàn
# tính theo khung hiển thị thật thay vì kích thước khuyến nghị: carousel trang chủ rộng
# ~870 px, mỗi banner Bảng tin NTD ~490 px. Vị trí khác chỉ chặn ảnh vụn, để các cỡ banner
# phổ biến như 728×90 (chèn ngang) hay 300×600 (sidebar) vẫn nhận.
FRAME_RULES = {
    (Banner.Placement.HOME_HERO, Banner.Kind.IMAGE): ((800, 300), (2.4, 3.0)),
    (Banner.Placement.EMPLOYER_DASHBOARD, Banner.Kind.IMAGE): ((700, 300), (2.2, 2.5)),
}
DEFAULT_MIN_SIZE = (200, 60)


def _rules(placement, kind):
    """``(min_size, ratio)``; ``ratio`` là ``None`` khi vị trí không có khung cố định."""
    return FRAME_RULES.get((placement, kind), (DEFAULT_MIN_SIZE, None))


def _ratio_error(placement):
    if placement == Banner.Placement.EMPLOYER_DASHBOARD:
        return _('Banner Bảng tin nhà tuyển dụng cần tỉ lệ khoảng 7:3, ví dụ 1400×600 px.')
    return _('Ảnh banner trang chủ cần tỉ lệ khoảng 8:3, ví dụ 1600×600 px.')


# EXIF Orientation 5–8 xoay 90°: ảnh chụp điện thoại lưu dọc nhưng hiển thị ngang.
_ROTATED_ORIENTATIONS = {5, 6, 7, 8}


def _displayed_size(image):
    """Kích thước sau khi xoay theo EXIF, đúng như ảnh được lưu (``reencode_image`` xoay)."""
    width, height = image.size
    if image.getexif().get(0x0112) in _ROTATED_ORIENTATIONS:
        return height, width
    return width, height


def upload_banner_image(*, upload, placement, kind, request=None):
    """Kiểm tra dung lượng, kích thước, tỉ lệ rồi lưu vào public media."""
    if upload is None:
        raise ValidationError({'file': _('Chọn file ảnh.')})
    (min_width, min_height), ratio = _rules(placement, kind)
    max_bytes = settings.IMAGE_UPLOAD_MAX_SIZE
    if getattr(upload, 'size', 0) > max_bytes:
        raise ValidationError(
            {'file': _('Ảnh tối đa %(size)s MB.') % {'size': f'{max_bytes / 1024 / 1024:g}'}}
        )
    validate_image_upload(upload)

    upload.seek(0)
    try:
        with open_bounded_image(upload) as image:
            width, height = _displayed_size(image)
            is_gif = image.format == 'GIF'
    except UnsafeImage as error:
        raise ValidationError({'file': _('Không đọc được file ảnh.')}) from error
    finally:
        upload.seek(0)

    if is_gif:
        raise ValidationError({'file': _('Chỉ nhận ảnh JPEG, PNG hoặc WebP.')})
    if width < min_width or height < min_height:
        raise ValidationError(
            {
                'file': _('Ảnh quá nhỏ, tối thiểu %(width)s×%(height)s px.')
                % {'width': min_width, 'height': min_height}
            }
        )
    if ratio and not ratio[0] <= width / height <= ratio[1]:
        raise ValidationError({'file': _ratio_error(placement)})

    saved = save_image_upload(
        upload,
        BANNER_DIRECTORY,
        request=request,
        max_dimensions=(BANNER_MAX_SIDE, BANNER_MAX_SIDE),
    )
    return {
        'path': saved['path'],
        'url': saved['url'],
        'width': saved['width'],
        'height': saved['height'],
    }
