"""Công ty mô phỏng: lên kế hoạch (hồ sơ + NTD + mật khẩu) rồi tạo đúng giờ đã hẹn.

``plan_company`` soạn toàn bộ dữ liệu (thuần, chưa ghi tài khoản); ``materialize_plan`` tạo
công ty, chủ tài khoản và thành viên đã xác thực từ bản kế hoạch. Công ty tạo ngẫu nhiên
không qua lịch dùng chung đường đó với mật khẩu không đăng nhập được.
"""

import secrets

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.employers.models import (
    Company,
    CompanyDocument,
    CompanyIndustry,
    EmployerVerificationCase,
    Industry,
    RecruiterProfile,
)

from ..domain.companies import SECTOR_BY_KEY, SECTORS, brand_name, company_profile, pick_sector
from ..domain.people import make_person
from ..models import ShowcasePlannedCompany
from .accounts import unique_email
from .media import save_logo, stock_image

DOCUMENT_PREFIX = 'showcase/documents'
OWNER_TITLES = (
    'Trưởng phòng Nhân sự',
    'HR Manager',
    'Giám đốc Nhân sự',
    'Trưởng phòng Hành chính – Nhân sự',
)


def sector_of(company):
    """Nhóm ngành của công ty theo lĩnh vực chính (công ty seed cũ không có nhóm riêng)."""
    names = list(
        company.company_industries.order_by('-is_primary').values_list('industry__name', flat=True)
    )
    for name in names:
        for sector in SECTORS:
            if name in sector.industries:
                return sector
    return None


def taken_brands():
    taken = set()
    for trade, legal in Company.objects.values_list('trade_name', 'company_name'):
        taken.update(word.lower() for word in f'{trade} {legal}'.split() if len(word) >= 4)
    for spec in ShowcasePlannedCompany.objects.filter(company__isnull=True).values_list(
        'spec', flat=True
    ):
        taken.add(spec.get('brand', '').lower())
    return taken


def generate_password():
    """Mật khẩu 12 ký tự dễ đọc (không 0/O, 1/l): hoa + thường/số + số + ký hiệu."""
    lower = 'abcdefghijkmnpqrstuvwxyz'
    upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
    digits = '23456789'
    body = ''.join(secrets.choice(lower + digits) for _ in range(9))
    return secrets.choice(upper) + body + secrets.choice(digits) + secrets.choice('@#$!')


def _planned_emails():
    emails = set()
    for spec in ShowcasePlannedCompany.objects.filter(company__isnull=True).values_list(
        'spec', flat=True
    ):
        emails.update(r['email'] for r in spec.get('recruiters', []))
    return emails


def _recruiter_spec(rnd, *, role, title, age_range, today, reserved, with_password):
    person = make_person(rnd, age_range=age_range, today=today)
    email = unique_email(person.email_handle)
    while email in reserved:
        email = unique_email(f'{person.email_handle}{rnd.randint(2, 99)}')
    reserved.add(email)
    password = generate_password() if with_password else ''
    return {
        'full_name': person.full_name,
        'gender': person.gender,
        'phone': person.phone,
        'email': email,
        'role': role,
        'title': title,
        'password_hash': make_password(password) if password else make_password(None),
    }, password


def plan_company(rnd, *, today, with_passwords=True):
    """Bản kế hoạch một công ty; trả ``(spec, {email: mật khẩu gốc})``."""
    sector = pick_sector(rnd)
    brand = brand_name(rnd, taken_brands())
    city = rnd.choice(('Hà Nội', 'Hà Nội', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Đà Nẵng'))
    profile = company_profile(rnd, sector, brand, city=city, this_year=today.year)
    reserved = _planned_emails()
    passwords = {}
    owner, password = _recruiter_spec(
        rnd,
        role=RecruiterProfile.CompanyRole.OWNER,
        title=rnd.choice(OWNER_TITLES),
        age_range=(29, 44),
        today=today,
        reserved=reserved,
        with_password=with_passwords,
    )
    recruiters = [owner]
    passwords[owner['email']] = password
    for _ in range(rnd.choice((0, 1, 1, 2))):
        member, password = _recruiter_spec(
            rnd,
            role=RecruiterProfile.CompanyRole.MEMBER,
            title=rnd.choice(sector.recruiter_titles),
            age_range=(24, 36),
            today=today,
            reserved=reserved,
            with_password=with_passwords,
        )
        recruiters.append(member)
        passwords[member['email']] = password
    spec = {
        **profile,
        'brand': brand,
        'sector': sector.key,
        'logo_seed': rnd.randint(1, 10**9),
        'recruiters': recruiters,
    }
    return spec, passwords


def _unique_phone(rnd, phone):
    while RecruiterProfile.objects.filter(verified_phone=phone).exists():
        phone = phone[:3] + ''.join(str(rnd.randint(0, 9)) for _ in range(7))
    return phone


def make_recruiter_ready(recruiter, *, now, phone):
    """Đủ điều kiện như NTD đã qua xác thực: SĐT, điều khoản, DPA, hồ sơ pháp lý được duyệt."""
    recruiter.registration_completed_at = now
    recruiter.terms_accepted_at = now
    recruiter.contact_phone = phone
    recruiter.verified_phone = phone
    recruiter.phone_verified_at = now
    recruiter.dpa_accepted_at = now
    recruiter.dpa_policy_version = settings.EMPLOYER_DPA_POLICY_VERSION
    recruiter.dpa_document_sha256 = settings.EMPLOYER_DPA_DOCUMENT_SHA256
    recruiter.save()
    company = recruiter.company
    case = EmployerVerificationCase.objects.create(
        recruiter=recruiter,
        company=company,
        verification_method=EmployerVerificationCase.VerificationMethod.BUSINESS_REGISTRATION,
        status=EmployerVerificationCase.Status.APPROVED,
        submitted_at=now,
        decided_at=now,
        decision_source=EmployerVerificationCase.DecisionSource.EXPLICIT_ADMIN,
        decision_reason='Hồ sơ mô phỏng.',
    )
    for doc_type, verification_case, file_name in (
        (CompanyDocument.DocType.BUSINESS_REGISTRATION, case, 'giay-dang-ky-doanh-nghiep.pdf'),
        (CompanyDocument.DocType.DATA_PROCESSING_AGREEMENT, None, 'thoa-thuan-xu-ly-du-lieu.pdf'),
    ):
        CompanyDocument.objects.create(
            company=company,
            recruiter=recruiter,
            uploaded_by=recruiter.user,
            verification_case=verification_case,
            doc_type=doc_type,
            file_url=f'{DOCUMENT_PREFIX}/{company.slug}-{doc_type}.pdf',
            file_name=file_name,
            mime_type='application/pdf',
            status=CompanyDocument.Status.APPROVED,
            reviewed_at=now,
        )


def _create_user(data, *, now):
    user = User.objects.create_user(
        email=data['email'],
        password=None,
        role=User.Role.EMPLOYER,
        full_name=data['full_name'],
        status=User.Status.ACTIVE,
    )
    user.password = data['password_hash']
    user.email_verified = True
    user.phone = data['phone']
    user.date_joined = now
    user.save(update_fields=['password', 'email_verified', 'phone', 'date_joined'])
    return user


PROFILE_FIELDS = (
    'company_name',
    'trade_name',
    'company_size',
    'founded_year',
    'description',
    'headline',
    'culture',
    'employee_benefits',
    'address',
    'markets',
    'target_customers',
)


@transaction.atomic
def materialize_spec(spec, *, now, rnd):
    """Tạo công ty + các NTD từ bản kế hoạch; trả ``Company``."""
    sector = SECTOR_BY_KEY[spec['sector']]
    owner_data, *member_data = spec['recruiters']
    owner_user = _create_user(owner_data, now=now)
    company = Company.objects.create(
        **{field: spec[field] for field in PROFILE_FIELDS},
        has_no_website=True,
        is_showcase=True,
        created_by=owner_user,
    )
    logo_rnd = type(rnd)(spec['logo_seed'])
    company.logo_url = save_logo(logo_rnd, spec['brand'], company.slug)
    company.cover_image_url = stock_image(rnd, f'office-{sector.key}', 'office', 'team')
    company.save(update_fields=['logo_url', 'cover_image_url', 'updated_at'])
    industries = {item.name: item for item in Industry.objects.filter(name__in=sector.industries)}
    chosen = [name for name in sector.industries if name in industries][: rnd.randint(1, 2)]
    CompanyIndustry.objects.bulk_create(
        [
            CompanyIndustry(company=company, industry=industries[name], is_primary=index == 0)
            for index, name in enumerate(chosen)
        ]
    )
    for data, user in [(owner_data, owner_user)] + [
        (item, _create_user(item, now=now)) for item in member_data
    ]:
        recruiter = RecruiterProfile.objects.create(
            user=user,
            company=company,
            company_role=data['role'],
            position_title=data['title'],
            gender=data['gender'],
        )
        make_recruiter_ready(recruiter, now=now, phone=_unique_phone(rnd, data['phone']))
    return company


def create_showcase_company(rnd, *, now):
    """Công ty ngẫu nhiên ngoài lịch (mật khẩu không đăng nhập được)."""
    spec, _passwords = plan_company(rnd, today=now.date(), with_passwords=False)
    return materialize_spec(spec, now=now, rnd=rnd)


def schedule_companies(rnd, slots):
    """Lên lịch một công ty cho mỗi mốc trong ``slots``; trả ``[(plan, mật khẩu theo email)]``."""
    planned = []
    for scheduled_at in slots:
        spec, passwords = plan_company(rnd, today=scheduled_at.date())
        plan = ShowcasePlannedCompany.objects.create(scheduled_at=scheduled_at, spec=spec)
        planned.append((plan, passwords))
    return planned


def materialize_due_plans(rnd, *, now):
    """Tạo các công ty đã tới giờ hẹn; trả danh sách công ty vừa tạo."""
    created = []
    due = ShowcasePlannedCompany.objects.filter(company__isnull=True, scheduled_at__lte=now)
    for plan in due:
        company = materialize_spec(plan.spec, now=timezone.now(), rnd=rnd)
        plan.company = company
        plan.materialized_at = timezone.now()
        plan.save(update_fields=['company', 'materialized_at'])
        created.append(company)
    return created


def has_pending_plans(now):
    return ShowcasePlannedCompany.objects.filter(
        company__isnull=True, scheduled_at__gt=now
    ).exists()
