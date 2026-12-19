"""Ứng viên mô phỏng: tài khoản, hồ sơ tìm việc và một CV builder đã xuất bản.

Nội dung CV lấy từ một CV mô phỏng có sẵn cùng vị trí (kinh nghiệm, dự án, kỹ năng
đã viết đầy đủ), hoặc từ nội dung mẫu theo vị trí khi chưa có; sau đó đổi trường học,
mốc thời gian theo tuổi và xáo kỹ năng để hai hồ sơ không giống hệt nhau.
"""

from copy import deepcopy
from decimal import Decimal

from django.db import transaction
from django.db.models import Count, Q

from apps.accounts.models import User
from apps.candidates.models import CandidateProfile
from apps.cv_templates.models import CvPositionProfile, CvTemplate
from apps.cvs.models import CvDraft, UserCv
from apps.cvs.services import create_user_cv, save_draft_as_version, update_draft
from apps.jobs.models import Job, JobCategoryAssignment

from ..domain.people import make_person, pick_university
from .accounts import create_showcase_user, showcase_email_filter

PROVINCE_NAMES = {
    'Hà Nội': 'Thành phố Hà Nội',
    'Hồ Chí Minh': 'Thành phố Hồ Chí Minh',
    'Đà Nẵng': 'Thành phố Đà Nẵng',
    'Hải Phòng': 'Thành phố Hải Phòng',
    'Cần Thơ': 'Thành phố Cần Thơ',
    'Bắc Ninh': 'Tỉnh Bắc Ninh',
    'Huế': 'Thành phố Huế',
    'Nghệ An': 'Tỉnh Nghệ An',
}
# (dải tuổi, band CV, số năm kinh nghiệm, lương mong muốn triệu đồng)
BANDS = (
    ((21, 23), 'entry', (0.3, 1.0), (8, 12)),
    ((24, 26), 'junior', (1.2, 2.8), (12, 18)),
    ((27, 30), 'mid', (3.0, 4.9), (18, 28)),
    ((31, 38), 'senior', (5.0, 9.0), (28, 45)),
)
THEME_COLORS = ('#0F766E', '#1D4ED8', '#00A66A', '#7C3AED', '#BE123C', '#C2410C', '#334155')
CV_TITLE_PATTERNS = (
    'CV {position} – {name}',
    'CV {position}',
    '{name} – {position}',
    'Hồ sơ {position}',
)


def _weighted_positions():
    """Vị trí có mẫu CV, trọng số theo số tin đang tuyển cùng chuyên môn."""
    profiles = CvPositionProfile.objects.filter(is_active=True).select_related('job_category')
    open_jobs = dict(
        JobCategoryAssignment.objects.filter(
            job__status=Job.Status.ACTIVE,
            role=JobCategoryAssignment.Role.PRIMARY_SPECIALIZATION,
        )
        .values_list('category_id')
        .annotate(total=Count('id'))
        .values_list('category_id', 'total')
    )
    return [(p.job_category, 1 + open_jobs.get(p.job_category_id, 0)) for p in profiles]


def pick_position(rnd):
    pairs = _weighted_positions()
    if not pairs:
        return None
    total = sum(weight for _p, weight in pairs)
    pick = rnd.uniform(0, total)
    for position, weight in pairs:
        pick -= weight
        if pick <= 0:
            return position
    return pairs[-1][0]


def _donor_content(rnd, position):
    """Nội dung CV của một ứng viên mô phỏng cũ cùng vị trí (None nếu không có)."""
    ids = list(
        UserCv.objects.filter(
            showcase_email_filter('user__'),
            position=position,
            cv_type=UserCv.CvType.BUILDER,
            latest_version__isnull=False,
        ).values_list('latest_version__content_json', flat=True)[:60]
    )
    return deepcopy(rnd.choice(ids)) if ids else None


def _section(content, key):
    return next((s for s in content.get('sections', []) if s.get('section_key') == key), None)


def _shift_experience(rnd, items, years, today):
    """Mốc thời gian liền nhau, việc gần nhất đang làm, tổng khoảng ``years`` năm."""
    months_total = max(4, int(years * 12))
    cursor_year, cursor_month = today.year, today.month
    remaining = months_total
    for index, item in enumerate(items):
        span = remaining if index == len(items) - 1 else max(4, remaining // (len(items) - index))
        span = min(span, remaining) if remaining > 0 else rnd.randint(6, 14)
        end = None if index == 0 else f'{cursor_year:04d}-{cursor_month:02d}'
        total = cursor_year * 12 + cursor_month - 1 - span
        start_year, start_month = divmod(total, 12)
        item['start_date'] = f'{start_year:04d}-{start_month + 1:02d}'
        item['end_date'] = end
        gap = rnd.randint(0, 2)
        cursor_year, cursor_month = divmod(total - gap, 12)
        cursor_month += 1
        remaining -= span


def personalize_content(rnd, content, *, donor, person, years, today):
    """Gắn phần kinh nghiệm/học vấn/kỹ năng của ``donor`` vào khung CV mới và cá nhân hóa."""
    content = deepcopy(content)
    if donor:
        for section in content.get('sections', []):
            donor_section = _section(donor, section.get('section_key'))
            if donor_section and donor_section.get('items'):
                section['items'] = deepcopy(donor_section['items'])
    experience = _section(content, 'experience')
    if experience and experience.get('items'):
        _shift_experience(rnd, experience['items'], years, today)
    education = _section(content, 'education')
    if education:
        start_year = person.birth_date.year + 18
        for item in education.get('items', [])[:1]:
            item['institution'] = pick_university(rnd, person.city)
            item['start_date'] = f'{start_year}-09'
            item['end_date'] = f'{start_year + 4}-06' if start_year + 4 <= today.year else None
    skills = _section(content, 'skills')
    if skills and len(skills.get('items', [])) > 4:
        items = skills['items']
        rnd.shuffle(items)
        skills['items'] = items[: rnd.randint(max(4, len(items) - 3), len(items))]
    return content


def _summary_text(content):
    summary = _section(content, 'summary')
    for item in (summary or {}).get('items', []):
        if isinstance(item.get('value'), str) and item['value'].strip():
            return item['value'].strip()
    return ''


def _band_for(person, today):
    age = today.year - person.birth_date.year
    for (low, high), band, years, salary in BANDS:
        if low <= age <= high:
            return band, years, salary
    return BANDS[-1][1:]


@transaction.atomic
def create_showcase_candidate(rnd, *, now):
    """Một ứng viên mới có hồ sơ và CV đã xuất bản; trả ``(user, cv)``."""
    today = now.date()
    position = pick_position(rnd)
    person = make_person(rnd, age_range=(21, 36), today=today)
    band, year_range, salary = _band_for(person, today)
    years = round(rnd.uniform(*year_range), 1)
    user = create_showcase_user(person, role=User.Role.CANDIDATE, joined_at=now)
    province = PROVINCE_NAMES.get(person.city, 'Thành phố Hà Nội')
    position_name = position.name if position else 'Nhân viên văn phòng'
    salary_min = rnd.randint(*salary)
    CandidateProfile.objects.update_or_create(
        user=user,
        defaults={
            'date_of_birth': person.birth_date,
            'gender': person.gender,
            'address': province,
            'current_position': position_name if years >= 1 else '',
            'desired_position': position_name,
            'experience_years': Decimal(str(years)),
            'education_level': rnd.choice(('university', 'university', 'university', 'college')),
            'expected_salary_min': Decimal(salary_min * 1_000_000),
            'expected_salary_max': Decimal((salary_min + rnd.choice((3, 5, 7))) * 1_000_000),
            'preferred_location': province,
            'preferred_work_type': rnd.choice(('onsite', 'onsite', 'hybrid', 'hybrid', 'remote')),
            'job_search_status': rnd.choice(('open_to_work', 'open_to_work', 'casually_looking')),
            'headline': position_name,
            'job_preferences_configured': True,
        },
    )
    template = rnd.choice(
        list(
            CvTemplate.objects.filter(
                lifecycle_status=CvTemplate.LifecycleStatus.PUBLISHED,
                current_published_version__isnull=False,
            )
        )
    )
    cv = create_user_cv(
        actor=user,
        title=rnd.choice(CV_TITLE_PATTERNS).format(position=position_name, name=person.full_name),
        template=template,
        position=position,
        experience_band=band,
        theme_color=rnd.choice(THEME_COLORS),
    )
    draft = CvDraft.objects.get(cv=cv)
    content = personalize_content(
        rnd,
        draft.content_json,
        donor=_donor_content(rnd, position) if position else None,
        person=person,
        years=years,
        today=today,
    )
    draft = update_draft(
        cv=cv,
        actor=user,
        content_json=content,
        layout_json=draft.layout_json,
        style_json=draft.style_json,
        expected_lock_version=draft.lock_version,
    )
    save_draft_as_version(cv=cv, actor=user, expected_lock_version=draft.lock_version, publish=True)
    if summary := _summary_text(content):
        CandidateProfile.objects.filter(user=user).update(bio=summary, career_objective=summary)
    UserCv.objects.filter(pk=cv.pk).update(
        is_default=True,
        recruiter_searchable=rnd.random() < 0.6,
        experience_years=_experience_choice(years),
    )
    return user, UserCv.objects.get(pk=cv.pk)


def _experience_choice(years):
    if years < 1:
        return 'under_1'
    if years > 5:
        return 'over_5'
    return str(int(years))


def candidates_with_cv():
    """Ứng viên mô phỏng có CV dùng được để ứng tuyển (đã có bản lưu hoặc tệp tải lên)."""
    return User.objects.filter(
        showcase_email_filter(),
        role=User.Role.CANDIDATE,
        is_active=True,
        status=User.Status.ACTIVE,
    ).filter(Q(cvs__latest_version__isnull=False) | Q(cvs__cv_type=UserCv.CvType.UPLOADED))
