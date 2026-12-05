"""Quy tắc thuần của danh mục kỹ năng, dùng chung cho model, service và app đối sánh."""

import re
import unicodedata

TRAIT_GROUP = 'Phẩm chất cá nhân'
POSITION_GROUP = 'Tên vị trí'
UNCOUNTED_GROUPS = (TRAIT_GROUP, POSITION_GROUP)

_DUPLICATE_SEPARATORS = re.compile(r'[\s.\-_/]+')


def duplicate_key(name):
    """Khóa gom các cách viết gần giống nhau của một kỹ năng."""
    text = unicodedata.normalize('NFC', str(name)).casefold()
    return _DUPLICATE_SEPARATORS.sub('', text)


def normalize_skill_name(name):
    """Khóa so khớp tên kỹ năng (`Skill.normalized_name`): gộp khoảng trắng, chữ thường."""
    return ' '.join(str(name).split()).lower()
