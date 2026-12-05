"""Điền sẵn thông tin cá nhân của CV từ hồ sơ ứng viên."""

import logging
from copy import deepcopy

from apps.candidates.models import CandidateProfile

from .assets import create_avatar_asset_from_profile

logger = logging.getLogger(__name__)


def profile_avatar_asset_id(actor):
    """Ảnh đại diện tài khoản đã chép thành ảnh CV; None nếu không có hoặc lỗi.

    Ảnh là phần thêm: lỗi chuyển ảnh không được làm hỏng việc tạo CV.
    """
    try:
        asset = create_avatar_asset_from_profile(actor=actor)
    except Exception:  # noqa: BLE001 - ảnh đại diện là phần thêm, không chặn tạo CV
        logger.warning('Could not copy the account avatar into a new CV.', exc_info=True)
        return None
    return asset.public_id if asset is not None else None


def prefill_from_candidate_profile(content_json, actor, *, fill_only=False, avatar_asset_id=None):
    """Ngày sinh, địa chỉ (và ảnh đại diện đã chép sẵn) lấy từ hồ sơ ứng viên.

    ``fill_only`` chỉ điền ô còn trống (CV đọc từ tệp đã có dữ liệu riêng).
    """
    content = deepcopy(content_json)
    personal_info = content.setdefault('personal_info', {})
    profile = CandidateProfile.objects.filter(user=actor).only('date_of_birth', 'address').first()
    if profile is not None:
        values = {
            'date_of_birth': profile.date_of_birth.isoformat() if profile.date_of_birth else '',
            'address': (profile.address or '').strip(),
        }
        for field, value in values.items():
            if value and (not fill_only or not personal_info.get(field)):
                personal_info[field] = value
    if avatar_asset_id and not personal_info.get('avatar_asset_id'):
        personal_info['avatar_asset_id'] = avatar_asset_id
    return content
