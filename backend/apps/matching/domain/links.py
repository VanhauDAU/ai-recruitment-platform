"""Nhận ra liên kết trong CV và loại của nó (GitHub, LinkedIn, website…).

Dùng ở hai chỗ: bước trích xuất lập danh sách liên hệ của hồ sơ (`contacts`), và
`profile_view` che liên kết tới hồ sơ cá nhân (mạng xã hội, trang GitHub) khi hồ sơ
được hiển thị ẩn danh, vì tên người dùng trong đường dẫn đủ để biết là ai.
"""

import re
from urllib.parse import urlsplit

# Tên miền → loại liên kết. Mọi loại ở đây trỏ tới một người cụ thể.
PROFILE_SITES = {
    'linkedin.com': 'linkedin',
    'github.com': 'github',
    'github.io': 'github',
    'gitlab.com': 'gitlab',
    'behance.net': 'behance',
    'dribbble.com': 'dribbble',
    'facebook.com': 'facebook',
    'fb.com': 'facebook',
    'instagram.com': 'instagram',
    'tiktok.com': 'tiktok',
    'youtube.com': 'youtube',
    'youtu.be': 'youtube',
    'x.com': 'x',
    'twitter.com': 'x',
}
WEBSITE = 'website'
REDACTED_LINK = '[liên kết]'

_SITES = '|'.join(re.escape(domain) for domain in sorted(PROFILE_SITES, key=len, reverse=True))
# Có giao thức hoặc "www.", hoặc tên miền của một trang hồ sơ kèm đường dẫn ("github.com/an").
# Không bắt đầu ngay sau chữ, "@" hay "." để không cắt vào giữa email hay tên miền khác.
URL = re.compile(
    rf'(?<![\w@.])(?:https?://|www\.)[^\s<>"\'`]+'
    rf'|(?<![\w@./])(?:[a-z0-9-]+\.)*(?:{_SITES})/[^\s<>"\'`]*',
    re.IGNORECASE,
)
# Dấu câu đứng cuối thường là của câu văn, không phải của đường dẫn.
_TRAILING = '.,;:!?)]}>…'


def split_tail(raw):
    """("đường dẫn", "dấu câu dính ở cuối")."""
    url = raw.rstrip(_TRAILING)
    # Giữ ")" khi đường dẫn có "(" tương ứng (trang Wikipedia, tên dự án có ngoặc).
    while url.count('(') > url.count(')') and raw[len(url) : len(url) + 1] == ')':
        url += ')'
    return url, raw[len(url) :]


def normalize_url(raw):
    """Đường dẫn đầy đủ (http/https) hoặc None nếu không phải một địa chỉ web hợp lệ."""
    url = raw.strip()
    if not re.match(r'https?://', url, re.IGNORECASE):
        url = f'https://{url}'
    try:
        parts = urlsplit(url)
    except ValueError:
        return None
    host = parts.hostname or ''
    if parts.scheme.lower() not in ('http', 'https') or '.' not in host or ' ' in url:
        return None
    return url


def _host(url):
    host = (urlsplit(url).hostname or '').lower()
    return host.removeprefix('www.').removeprefix('m.')


def link_kind(url):
    host = _host(url)
    for domain, kind in PROFILE_SITES.items():
        if host == domain or host.endswith(f'.{domain}'):
            return kind
    return WEBSITE


# Đường dẫn dưới trang hồ sơ không phải chính trang hồ sơ (bài đăng, video).
_NOT_PROFILE_PATHS = ('watch', 'video', 'videos', 'reel', 'reels', 'posts', 'p', 'status', 'shorts')


def is_profile_link(url):
    """Trang hồ sơ của một người (github.com/an, linkedin.com/in/an), không phải một repo hay bài đăng."""
    kind = link_kind(url)
    if kind == WEBSITE:
        return False
    segments = [segment for segment in urlsplit(url).path.split('/') if segment]
    if kind == 'linkedin':
        return segments[:1] in (['in'], ['pub'])
    if _host(url).endswith('github.io'):
        return True
    return len(segments) == 1 and segments[0].lower() not in _NOT_PROFILE_PATHS


def display_url(url):
    """Địa chỉ gọn để hiển thị: bỏ giao thức, "www." và dấu "/" cuối."""
    parts = urlsplit(url)
    shown = _host(url) + parts.path.rstrip('/')
    return f'{shown}?{parts.query}' if parts.query else shown


def find_links(text):
    """Các đường dẫn hợp lệ trong `text`, theo thứ tự xuất hiện."""
    links = []
    for match in URL.finditer(text):
        url = normalize_url(split_tail(match.group())[0])
        if url:
            links.append(url)
    return links


def redact_profile_links(text):
    """Thay đường dẫn tới hồ sơ cá nhân bằng `REDACTED_LINK`; website, trang dự án giữ nguyên."""

    def replace(match):
        raw, tail = split_tail(match.group())
        url = normalize_url(raw)
        if url and link_kind(url) != WEBSITE:
            return REDACTED_LINK + tail
        return match.group()

    return URL.sub(replace, text)
