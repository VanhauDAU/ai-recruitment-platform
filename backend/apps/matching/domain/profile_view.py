"""Hồ sơ trích xuất từ một CV, ở dạng được phép hiển thị (danh sách trắng trường).

`MatchDocument.profile_json` là đầu vào của bước chấm điểm và chứa cả chữ nguyên văn
của CV (`chunks`, câu bằng chứng). Chỉ các trường kể ra ở đây mới ra khỏi backend,
theo người xem:

| Trường | Chủ CV (`owner`) | NTD tìm kiếm (`recruiter_search`) |
| --- | --- | --- |
| Chức danh, kỹ năng theo nhóm, số tháng và mức kinh nghiệm, học vấn, cấp bậc, ngoại ngữ | có | có |
| Nội dung từng mục của CV (`sections`: tóm tắt, từng công việc kèm mô tả, dự án, học vấn, kỹ năng, chứng chỉ, giải thưởng, hoạt động, ngoại ngữ) | có | có |
| Mục `other` của CV tải lên (chữ không xếp được vào mục nào, có thể lẫn thông tin cá nhân) | có | không |
| Liên hệ (`contacts`: email, số điện thoại, LinkedIn, GitHub, website) | có | không |
| Đường dẫn tới hồ sơ cá nhân (GitHub, LinkedIn, mạng xã hội) trong nội dung các mục | có | thay bằng `[liên kết]` |
| Câu bằng chứng, `chunks` | không | không |

Email và số điện thoại đã bị bỏ khỏi `sections` ngay khi trích xuất (`make_sections`);
phần đầu trang, thông tin cá nhân và người tham chiếu của CV tải lên không được đưa vào
`sections`. Tên ứng viên có thể xuất hiện trong câu văn, nên bên trả kết quả cho nhà tuyển
dụng tìm kiếm còn che họ tên bằng `redact_name`.

Hàm thuần, không đọc DB: selectors (ứng viên và nhà tuyển dụng xem hồ sơ của một CV cụ
thể) và services (tìm ứng viên) cùng dùng.
"""

from .links import redact_profile_links

OWNER = 'owner'
RECRUITER_SEARCH = 'recruiter_search'
REDACTED_NAME = '[ứng viên]'
CARD_EXPERIENCE_ITEMS = 3
CARD_EDUCATION_ITEMS = 2


def _skill_groups(skills):
    groups = {}
    for skill in skills:
        groups.setdefault(skill.get('group') or '', []).append(skill['name'])
    return [{'group': group, 'skills': names} for group, names in groups.items()]


def _anonymous_item(item):
    return {
        **item,
        'title': redact_profile_links(item['title']),
        'subtitle': redact_profile_links(item['subtitle']),
        'lines': [redact_profile_links(line) for line in item['lines']],
    }


def _sections(profile, audience):
    sections = profile.get('sections') or []
    if audience != RECRUITER_SEARCH:
        return sections
    return [
        {**section, 'items': [_anonymous_item(item) for item in section['items']]}
        for section in sections
        if section['key'] != 'other'
    ]


def public_cv_profile(profile, *, audience):
    """Các trường của `profile_json` được phép hiển thị cho `audience`."""
    experience = profile.get('experience') or {}
    return {
        'source': profile.get('source', ''),
        'language': profile.get('language', ''),
        'title': profile.get('title', ''),
        'skill_groups': _skill_groups(profile.get('skills') or []),
        'experience': {
            'months': experience.get('months'),
            'band': experience.get('band', ''),
            'estimated': experience.get('basis') == 'whole_text',
            'item_count': len(experience.get('items') or []),
        },
        'education_level': (profile.get('education') or {}).get('level', ''),
        'position_level': profile.get('position_level', ''),
        'languages': [
            {'code': row['code'], 'level': row.get('level', '')}
            for row in profile.get('languages') or []
        ],
        'sections': _sections(profile, audience),
        'contacts': (profile.get('contacts') or []) if audience == OWNER else [],
        'missing': (profile.get('quality') or {}).get('missing', []),
    }


def redact_name(shown, full_name):
    """Che họ tên ứng viên trong mọi dòng chữ của hồ sơ đã lọc bằng `public_cv_profile`."""
    name = ' '.join((full_name or '').split())
    if len(name) < 4:
        return shown
    target = name.casefold()

    def clean(text):
        lowered, parts, cursor = text.casefold(), [], 0
        # `casefold` có thể đổi độ dài chuỗi với vài ký tự hiếm; khi đó giữ nguyên dòng.
        if len(lowered) != len(text):
            return text
        while (found := lowered.find(target, cursor)) != -1:
            parts += [text[cursor:found], REDACTED_NAME]
            cursor = found + len(target)
        return ''.join(parts) + text[cursor:]

    sections = [
        {
            **section,
            'items': [
                {
                    **item,
                    'title': clean(item['title']),
                    'subtitle': clean(item['subtitle']),
                    'lines': [clean(line) for line in item['lines']],
                }
                for item in section['items']
            ],
        }
        for section in shown['sections']
    ]
    return {**shown, 'title': clean(shown['title']), 'sections': sections}


def _section_items(shown, key):
    return next((section['items'] for section in shown['sections'] if section['key'] == key), [])


def search_card(shown):
    """Tóm tắt cho thẻ ứng viên trong danh sách Tìm CV, từ hồ sơ đã ẩn danh.

    Kinh nghiệm chỉ gồm chức danh và mốc thời gian, **không** có tên công ty (`subtitle`):
    danh sách không ghi nhật ký truy cập như màn xem chi tiết. Việc mới nhất trước; CV tải
    lên không có mục con theo công việc nên không có mốc. Học vấn lấy bằng cấp và trường
    (CV tải lên: dòng đầu của khối học vấn).
    """
    jobs = [item for item in _section_items(shown, 'experience') if item['title']]
    # Đang làm (có ngày bắt đầu, chưa có ngày kết thúc) trước, rồi theo ngày kết thúc giảm dần.
    jobs.sort(
        key=lambda item: (
            item['end'] is None and bool(item['start']),
            item['end'] or '',
            item['start'] or '',
        ),
        reverse=True,
    )
    schools = []
    for item in _section_items(shown, 'education'):
        title = item['title'] or next(iter(item['lines']), '')
        if title:
            schools.append({'title': title, 'subtitle': item['subtitle']})
    return {
        'experience': [
            {'title': item['title'], 'start': item['start'], 'end': item['end']}
            for item in jobs[:CARD_EXPERIENCE_ITEMS]
        ],
        'experience_count': len(jobs),
        'education': schools[:CARD_EDUCATION_ITEMS],
    }
