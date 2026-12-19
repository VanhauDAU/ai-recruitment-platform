"""Đưa dữ liệu seed cũ về cùng chuẩn mô phỏng (chạy một lần, có chế độ xem trước).

- Đánh dấu ``is_showcase`` cho công ty mà mọi NTD đều là tài khoản mô phỏng.
- Đổi tên các công ty seed mang tên thương hiệu có thật (FPT, Viettel, Shopee…) thành
  thương hiệu tự đặt cùng ngành, kèm giới thiệu, logo, ảnh bìa mới.
- Bỏ dấu vết "demo": slug ``…-demo``, email ``@demo.local``/``*.invalid`` của NTD và ứng
  viên đổi sang hộp thư mô phỏng theo họ tên; NTD seed mang tên công ty được đặt tên người.
"""

import re

from django.db import transaction
from django.db.models import Count, Q
from django.utils.text import slugify

from apps.accounts.models import User
from apps.applications.models import Application
from apps.employers.models import Company, CompanyImage, RecruiterProfile
from apps.jobs.models import Job
from apps.messaging.models import InterviewAppointment
from apps.sitecontent.models import Banner

from ..domain.companies import SECTORS, brand_name, company_profile, short_brand
from ..domain.people import make_person
from .accounts import showcase_domain, showcase_email_filter, unique_email
from .companies import sector_of, taken_brands
from .media import save_logo, stock_image

# Tên thương hiệu thật còn sót từ lệnh seed_demo_jobs (chỉ dữ liệu mô phỏng mang tên này),
# kèm các cách viết tắt xuất hiện trong tiêu đề/mô tả tin và tên tài khoản NTD.
REAL_BRANDS = {
    'FPT Software': ('FPT Software', 'FPT'),
    'Viettel Solutions': ('Viettel Solutions', 'Viettel'),
    'VNG Corporation': ('VNG Corporation', 'VNG'),
    'Ngân hàng Techcombank': ('Ngân hàng Techcombank', 'Techcombank', 'TCB'),
    'Công ty CP MoMo': ('Công ty CP MoMo', 'MoMo'),
    'Shopee Việt Nam': ('Shopee Việt Nam', 'Shopee'),
    'Tập đoàn Vingroup': ('Tập đoàn Vingroup', 'Vingroup'),
    'Công ty TNHH Quanta': ('Công ty TNHH Quanta', 'Quanta'),
}
REAL_BRAND_NAMES = tuple(REAL_BRANDS)
BRAND_PATTERN = re.compile(
    r'(?<!\w)(?:'
    + '|'.join(
        re.escape(alias)
        for alias in sorted({a for aliases in REAL_BRANDS.values() for a in aliases}, key=len)[::-1]
    )
    + r')(?!\w)',
    re.IGNORECASE,
)
JOB_TEXT_FIELDS = ('title', 'description', 'requirements', 'benefits', 'work_schedule_note')
BANNER_TEXT_FIELDS = ('eyebrow', 'title', 'subtitle', 'cta_label', 'cta_secondary_label')
DEMO_WORD = re.compile(r'\s*\bdemo\b', re.IGNORECASE)
SECTOR_FOR_INDUSTRY_FALLBACK = 'software'


def adoptable_companies():
    """Công ty chưa đánh dấu mà mọi NTD (và người tạo) đều là tài khoản mô phỏng."""
    real_members = (
        RecruiterProfile.objects.filter(company__isnull=False)
        .exclude(showcase_email_filter('user__'))
        .values('company_id')
    )
    return (
        Company.objects.filter(is_showcase=False)
        .filter(showcase_email_filter('created_by__'))
        .annotate(members=Count('recruiters'))
        .filter(members__gt=0)
        .exclude(pk__in=real_members)
    )


def _unique_slug(name, company):
    base = slugify(name) or 'cong-ty'
    slug, suffix = base, 1
    while Company.objects.filter(slug=slug).exclude(pk=company.pk).exists():
        suffix += 1
        slug = f'{base}-{suffix}'
    return slug


def _rebrand(rnd, company, today):
    sector = sector_of(company) or next(s for s in SECTORS if s.key == SECTOR_FOR_INDUSTRY_FALLBACK)
    brand = brand_name(rnd, taken_brands())
    city = 'Hồ Chí Minh' if 'Hồ Chí Minh' in (company.address or '') else 'Hà Nội'
    profile = company_profile(rnd, sector, brand, city=city, this_year=today.year)
    for field, value in profile.items():
        setattr(company, field, value)
    company.slug = _unique_slug(profile['company_name'], company)
    company.email = ''
    company.has_no_website = True
    company.website_url = ''
    company.logo_url = save_logo(rnd, brand, company.slug)
    company.cover_image_url = stock_image(rnd, f'office-{sector.key}', 'office', 'team') or (
        company.cover_image_url
    )
    company.save()
    # Ảnh giới thiệu cũ là của thương hiệu thật, không còn đúng với tên mới.
    CompanyImage.objects.filter(company=company).delete()
    return company


def _scrub_jobs(company):
    """Tin cũ của công ty vừa đổi thương hiệu không còn nhắc tên thương hiệu thật."""
    brand = short_brand(company.company_name, company.trade_name)
    for job in Job.objects.filter(company=company):
        changed = []
        for field in JOB_TEXT_FIELDS:
            text = getattr(job, field) or ''
            scrubbed = BRAND_PATTERN.sub(brand, text)
            if scrubbed != text:
                setattr(job, field, scrubbed)
                changed.append(field)
        if 'title' in changed:
            job.slug = f'{slugify(job.title)}-{job.public_id}'
            changed.append('slug')
        if changed:
            job.save(update_fields=[*changed, 'updated_at'])


def _retarget_banners(slug_map, rebranded):
    """Banner trỏ tới trang công ty cũ đổi sang slug mới; chữ nhắc thương hiệu thật đổi theo.

    ``slug_map``: ``{slug cũ: slug mới}``; ``rebranded``: ``{slug cũ: công ty vừa đổi thương
    hiệu}``. Ảnh banner không sửa tự động được nên trả về các banner đã đổi để xem lại.
    """
    by_id = {company.pk: company for company in rebranded.values()}
    touched = []
    for banner in Banner.objects.all():
        changed, company = [], by_id.get(banner.company_id)
        for field in ('cta_url', 'cta_secondary_url'):
            url = getattr(banner, field)
            for old, new in slug_map.items():
                pattern = rf'/cong-ty/{re.escape(old)}(?=$|[/?#])'
                if re.search(pattern, url):
                    url = re.sub(pattern, f'/cong-ty/{new}', url)
                    company = company or rebranded.get(old)
            if url != getattr(banner, field):
                setattr(banner, field, url)
                changed.append(field)
        if company is not None:
            brand = short_brand(company.company_name, company.trade_name)
            for field in BANNER_TEXT_FIELDS:
                text = getattr(banner, field) or ''
                if BRAND_PATTERN.search(text):
                    setattr(banner, field, BRAND_PATTERN.sub(brand, text))
                    changed.append(field)
        if changed:
            banner.save(update_fields=[*changed, 'updated_at'])
            touched.append(f'banner {banner.pk} ({", ".join(changed)}): kiểm tra lại ảnh')
    return touched


def _strip_demo_names():
    """Tên hiển thị còn chữ "Demo" (tài khoản quản trị seed, ứng viên thử): bỏ chữ đó, giữ email."""
    renamed = []
    for user in User.objects.filter(full_name__iregex=r'\mdemo\M'):
        old = user.full_name
        user.full_name = DEMO_WORD.sub('', old).strip() or old
        if user.full_name == old:
            continue
        user.save(update_fields=['full_name'])
        Application.objects.filter(candidate=user, contact_name=old).update(
            contact_name=user.full_name
        )
        renamed.append(f'{old} → {user.full_name}')
    return renamed


def _demo_traces(company):
    return (
        company.slug.endswith('-demo')
        or '-demo-' in company.slug
        or (company.email or '').endswith(('.demo.local', '.invalid'))
    )


def _rename_account(rnd, user, today, *, rename_person):
    """Email theo họ tên ở hộp thư mô phỏng (và tên người nếu đang mang tên công ty)."""
    old_email = user.email
    if rename_person:
        person = make_person(rnd, age_range=(28, 42), today=today)
        user.full_name = person.full_name
        handle = person.email_handle
    else:
        parts = user.full_name.split()
        person = make_person(rnd, today=today)
        handle = (
            f'{parts[-1]}.{parts[0]}{person.email_handle[-2:]}' if parts else person.email_handle
        )
    user.email = unique_email(handle)
    user.save(update_fields=['email', 'full_name'])
    if rename_person:
        RecruiterProfile.objects.filter(user=user).update(gender=person.gender)
    Application.objects.filter(candidate=user, contact_email__iexact=old_email).update(
        contact_email=user.email, contact_name=user.full_name
    )
    return old_email, user.email


def legacy_accounts():
    """Tài khoản mô phỏng còn email seed cũ (``@demo.local``, ``*.invalid``)."""
    return (
        User.objects.filter(
            showcase_email_filter(),
            role__in=(User.Role.EMPLOYER, User.Role.CANDIDATE),
            is_deleted=False,
        )
        .exclude(email__iendswith=f'@{showcase_domain()}')
        .order_by('pk')
    )


@transaction.atomic
def naturalize(rnd, *, today, apply=False):
    """Thực hiện (``apply``) hoặc chỉ đếm các thay đổi; trả dict báo cáo."""
    report = {
        'adopt': list(adoptable_companies().values_list('company_name', flat=True)),
        'rebrand': list(
            Company.objects.filter(company_name__in=REAL_BRAND_NAMES).values_list(
                'company_name', flat=True
            )
        ),
        'slugs': [],
        'accounts': legacy_accounts().count(),
        'renamed_accounts': [],
        'banners': [],
        'demo_names': list(
            User.objects.filter(full_name__iregex=r'\mdemo\M').values_list('full_name', flat=True)
        ),
        'meeting_links': InterviewAppointment.objects.filter(
            meeting_url__contains='procv-demo-'
        ).count(),
    }
    if not apply:
        report['slugs'] = [
            c.slug
            for c in Company.objects.filter(Q(slug__contains='-demo') | Q(email__contains='demo'))
            if _demo_traces(c)
        ]
        return report
    adoptable_companies().update(is_showcase=True)
    # Tên công ty lấy trước khi đổi thương hiệu: tài khoản mang tên công ty cũ cũng phải đổi.
    company_names = set(Company.objects.values_list('company_name', flat=True))
    rebranded, slug_map = {}, {}
    for company in Company.objects.filter(company_name__in=REAL_BRAND_NAMES):
        old, old_slug = company.company_name, company.slug
        _rebrand(rnd, company, today)
        _scrub_jobs(company)
        rebranded[old_slug] = company
        slug_map[old_slug] = company.slug
        report['slugs'].append(f'{old} → {company.company_name} ({company.slug})')
    # Slug/email seed bỏ ở mọi công ty còn dấu vết, kể cả công ty chưa đánh dấu mô phỏng.
    for company in Company.objects.exclude(pk__in=[c.pk for c in rebranded.values()]):
        if not _demo_traces(company):
            continue
        if not company.trade_name:
            company.trade_name = short_brand(company.company_name)
            company.save(update_fields=['trade_name'])
        old_slug = company.slug
        company.slug = _unique_slug(company.company_name, company)
        if (company.email or '').endswith(('.demo.local', '.invalid')):
            company.email = ''
        company.save(update_fields=['slug', 'email', 'updated_at'])
        slug_map[old_slug] = company.slug
        report['slugs'].append(f'{old_slug} → {company.slug}')
    for user in legacy_accounts().iterator(chunk_size=200):
        rename_person = (
            user.full_name in company_names
            or not user.full_name.strip()
            or bool(BRAND_PATTERN.search(user.full_name))
        )
        report['renamed_accounts'].append(
            (*_rename_account(rnd, user, today, rename_person=rename_person), user.role)
        )
    report['demo_names'] = _strip_demo_names()
    report['banners'] = _retarget_banners(slug_map, rebranded)
    for interview in InterviewAppointment.objects.filter(meeting_url__contains='procv-demo-'):
        interview.meeting_url = interview.meeting_url.replace('procv-demo-', 'procv-')
        interview.save(update_fields=['meeting_url', 'updated_at'])
    return report
