"""Điền sẵn thông tin cá nhân của CV từ hồ sơ ứng viên."""

import logging
from copy import deepcopy

from apps.candidates.models import CandidateProfile

from .assets import create_avatar_asset_from_profile

logger = logging.getLogger(__name__)


def prefill_from_candidate_profile(content_json, actor, *, fill_only=False, with_avatar=False):
    """Ngày sinh, địa chỉ (và tuỳ chọn ảnh đại diện) lấy từ hồ sơ ứng viên.

    ``fill_only`` chỉ điền ô còn trống (CV đọc từ tệp đã có dữ liệu riêng). Ảnh lỗi
    hoặc không chuyển được thì bỏ qua: tạo CV không được hỏng vì ảnh đại diện.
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
    if with_avatar and not personal_info.get('avatar_asset_id'):
        try:
            asset = create_avatar_asset_from_profile(actor=actor)
        except Exception:  # noqa: BLE001 - ảnh đại diện là phần thêm, không chặn tạo CV
            logger.warning('Could not copy the account avatar into a new CV.', exc_info=True)
            asset = None
        if asset is not None:
            personal_info['avatar_asset_id'] = asset.public_id
    return content
