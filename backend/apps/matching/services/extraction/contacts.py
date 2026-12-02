"""Liên hệ của CV (`profile_json.contacts`): email, số điện thoại, LinkedIn, GitHub, website…

Chỉ để hiển thị cho người được xem CV gốc (chủ CV, nhà tuyển dụng nhận hồ sơ), không
vào `chunks` hay bước chấm. `domain.profile_view` bỏ cả danh sách khi hồ sơ hiển thị
ẩn danh.
"""

import re

from apps.cvs.services import contact_matches

from ...domain.links import (
    URL,
    WEBSITE,
    display_url,
    find_links,
    is_profile_link,
    link_kind,
    normalize_url,
)

MAX_CONTACTS = 8
# Thứ tự hiển thị: cách liên lạc trước, rồi hồ sơ nghề nghiệp, mạng xã hội, website.
KIND_ORDER = (
    'email', 'phone', 'linkedin', 'github', 'gitlab', 'behance', 'dribbble',
    'facebook', 'instagram', 'tiktok', 'youtube', 'x', WEBSITE,
)  # fmt: skip


def _email(value):
    return {'kind': 'email', 'value': value, 'url': f'mailto:{value}'}


def _phone(value):
    return {'kind': 'phone', 'value': value, 'url': f'tel:{re.sub(r"[^0-9+]", "", value)}'}


def _link(url):
    return {'kind': link_kind(url), 'value': display_url(url), 'url': url}


def _from_uri(uri):
    """Một đích liên kết lưu trong tệp (annotation PDF, hyperlink DOCX).

    Tệp hay gắn link cho từng dự án (repo, trang demo) nên chỉ lấy email, số điện thoại và
    trang hồ sơ của người viết CV; website chỉ tính khi CV in nó ở phần liên hệ.
    """
    scheme, _, rest = uri.partition(':')
    scheme = scheme.lower()
    if scheme == 'mailto':
        address = rest.split('?', 1)[0].strip()
        return _email(address) if '@' in address else None
    if scheme == 'tel':
        return _phone(rest.strip()) if rest.strip() else None
    url = normalize_url(uri) if scheme in ('http', 'https') else None
    return _link(url) if url and is_profile_link(url) else None


def _key(contact):
    value = contact['value'].casefold().rstrip('/')
    if contact['kind'] == 'phone':
        value = re.sub(r'\D', '', value)[-9:]
    return contact['kind'], value


def _from_line(line, *, contact_section):
    found = [
        _link(url)
        for url in find_links(line)
        if is_profile_link(url) or (contact_section and link_kind(url) == WEBSITE)
    ]
    # Chữ số trong đường dẫn ("linkedin.com/in/an-123456789") không phải số điện thoại.
    for kind, value in contact_matches(URL.sub(' ', line)):
        if kind == 'email':
            found.append(_email(value))
        elif contact_section:
            found.append(_phone(value))
    return found


def cv_contacts(contact_lines, other_lines=(), uris=()):
    """Liên hệ của CV, bỏ trùng, theo `KIND_ORDER`, tối đa `MAX_CONTACTS`.

    `contact_lines`: phần liên hệ của CV, lấy mọi loại. `other_lines`: phần còn lại, chỉ lấy
    email và trang hồ sơ (số trong câu văn dễ nhầm số điện thoại, link trong mục dự án là
    của dự án). `uris`: đích liên kết lưu trong tệp.
    """
    found = []
    for line in contact_lines:
        found += _from_line(line, contact_section=True)
    for line in other_lines:
        found += _from_line(line, contact_section=False)
    found += [contact for contact in map(_from_uri, uris) if contact]
    unique = {}
    for contact in found:
        unique.setdefault(_key(contact), contact)
    ordered = sorted(unique.values(), key=lambda contact: KIND_ORDER.index(contact['kind']))
    return ordered[:MAX_CONTACTS]
