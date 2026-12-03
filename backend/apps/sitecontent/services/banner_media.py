"""Upload ảnh banner (carousel trang chủ và các vị trí banner khác)."""

from django.utils.translation import gettext as _
from rest_framework.exceptions import ValidationError

from common.files.images import UnsafeImage, open_bounded_image
from common.storage.media import save_image_upload, validate_image_upload

from ..models import Banner

BANNER_DIRECTORY = 'site/banners'
BANNER_MAX_SIDE = 2400
# Slide "ảnh + link" của carousel trang chủ: khuyến nghị 1600×600 (8:3). Trang quản trị
# cắt ảnh về đúng khung trước khi gửi; mức sàn 960×360 nhận được ảnh banner
# 1000 px phổ biến mà vẫn đủ nét ở khung ~870 px của carousel.
HERO_IMAGE_MAX_BYTES = 1536 * 1024
HERO_IMAGE_MIN_SIZE = (960, 360)
HERO_IMAGE_RATIO = (2.4, 3.0)
# Banner Bảng tin NTD: khung 7:3, chuẩn 1400×600, hiện 2 banner cạnh nhau.
EMPLOYER_IMAGE_MIN_SIZE = (1050, 450)
EMPLOYER_IMAGE_RATIO = (2.2, 2.5)
DEFAULT_MAX_BYTES = 1024 * 1024
DEFAULT_MIN_SIZE = (400, 200)


def _rules(placement, kind):
    if kind == Banner.Kind.IMAGE and placement == Banner.Placement.HOME_HERO:
        return HERO_IMAGE_MAX_BYTES, HERO_IMAGE_MIN_SIZE, HERO_IMAGE_RATIO
    if kind == Banner.Kind.IMAGE and placement == Banner.Placement.EMPLOYER_DASHBOARD:
        return HERO_IMAGE_MAX_BYTES, EMPLOYER_IMAGE_MIN_SIZE, EMPLOYER_IMAGE_RATIO
    return DEFAULT_MAX_BYTES, DEFAULT_MIN_SIZE, None


def _ratio_error(placement):
    if placement == Banner.Placement.EMPLOYER_DASHBOARD:
        return _('Banner Bảng tin nhà tuyển dụng cần tỉ lệ khoảng 7:3, ví dụ 1400×600 px.')
    return _('Ảnh banner trang chủ cần tỉ lệ khoảng 8:3, ví dụ 1600×600 px.')


def upload_banner_image(*, upload, placement, kind, request=None):
    """Kiểm tra dung lượng, kích thước, tỉ lệ rồi lưu vào public media."""
    if upload is None:
        raise ValidationError({'file': _('Chọn file ảnh.')})
    max_bytes, (min_width, min_height), ratio = _rules(placement, kind)
    if getattr(upload, 'size', 0) > max_bytes:
        raise ValidationError({'file': _('Ảnh tối đa %(size)s KB.') % {'size': max_bytes // 1024}})
    validate_image_upload(upload)

    upload.seek(0)
    try:
        with open_bounded_image(upload) as image:
            width, height = image.size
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
