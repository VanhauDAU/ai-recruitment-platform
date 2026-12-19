"""Tin tuyển dụng mô phỏng: dựng từ một tin mẫu cùng ngành rồi biến đổi lương, địa điểm, hạn.

Nguồn là các tin của công ty mô phỏng đã có (nội dung viết sẵn, đủ mô tả/yêu cầu/phúc
lợi), nên tin mới đúng ngành của công ty đăng mà không cần sinh văn bản.
"""

from datetime import timedelta

from django.db import transaction
from django.db.models import Count, F, Q

from apps.employers.models import Company, RecruiterProfile
from apps.jobs.models import (
    Job,
    JobBenefit,
    JobCategoryAssignment,
    JobLanguageRequirement,
    JobLocation,
    JobSkill,
    JobWorkSchedule,
)
from apps.locations.models import Location

from .companies import sector_of

VISIBILITY_DAYS = 30
CITY_PROVINCES = {
    'Hà Nội': 'Thành phố Hà Nội',
    'Hồ Chí Minh': 'Thành phố Hồ Chí Minh',
    'Đà Nẵng': 'Thành phố Đà Nẵng',
    'Hải Phòng': 'Thành phố Hải Phòng',
    'Cần Thơ': 'Thành phố Cần Thơ',
}
COPIED_FIELDS = (
    'title',
    'description',
    'requirements',
    'benefits',
    'application_reasons',
    'work_schedule_note',
    'work_type',
    'work_types',
    'employment_type',
    'experience_years',
    'position_level',
    'education_level',
    'gender_requirement',
    'age_min',
    'age_max',
    'income_display_type',
    'currency',
    'salary_type',
)


def showcase_jobs():
    return Job.objects.filter(company__is_showcase=True)


def company_city(company):
    """Thành phố đặt văn phòng, đọc từ đuôi địa chỉ công ty."""
    address = company.address or ''
    for city in CITY_PROVINCES:
        if city in address:
            return city
    return 'Hồ Chí Minh' if 'HCM' in address.upper() else 'Hà Nội'


def _source_job(rnd, company):
    sector = sector_of(company)
    pool = showcase_jobs().exclude(company=company).filter(status=Job.Status.ACTIVE)
    if sector is not None:
        same = pool.filter(company__company_industries__industry__name__in=sector.industries)
        if same.exists():
            pool = same
    ids = list(pool.values_list('pk', flat=True).distinct()[:400])
    return Job.objects.get(pk=rnd.choice(ids)) if ids else None


def _salary(rnd, source):
    if source.salary_type == Job.SalaryType.NEGOTIABLE:
        return None, None
    factor = rnd.choice((0.9, 0.95, 1.0, 1.05, 1.1, 1.15))
    step = 500_000 if source.currency == Job.Currency.VND else 50

    def scaled(amount):
        if amount is None:
            return None
        return max(step, round(float(amount) * factor / step) * step)

    return scaled(source.salary_min), scaled(source.salary_max)


def pick_poster(rnd, company):
    recruiters = list(
        RecruiterProfile.objects.filter(company=company, user__is_active=True).select_related(
            'user'
        )
    )
    return rnd.choice(recruiters).user if recruiters else company.created_by


def _ward(rnd, city):
    province = CITY_PROVINCES.get(city, 'Thành phố Hà Nội')
    ids = list(
        Location.objects.filter(level='ward', parent__name=province).values_list('pk', flat=True)
    )
    return Location.objects.get(pk=rnd.choice(ids)) if ids else None


@transaction.atomic
def post_job(rnd, company, *, now):
    """Đăng một tin đang tuyển cho ``company``; ``None`` khi chưa có tin mẫu nào."""
    source = _source_job(rnd, company)
    if source is None:
        return None
    salary_min, salary_max = _salary(rnd, source)
    job = Job.objects.create(
        **{field: getattr(source, field) for field in COPIED_FIELDS},
        posted_by=pick_poster(rnd, company),
        company=company,
        salary_min=salary_min,
        salary_max=salary_max,
        number_of_vacancies=rnd.choice((1, 1, 2, 2, 3, 5)),
        deadline=(now + timedelta(days=rnd.choice((14, 21, 30, 30, 45)))).date(),
        status=Job.Status.ACTIVE,
        published_at=now,
        submitted_at=now,
        approved_at=now,
        first_approved_at=now,
        requested_visibility_days=VISIBILITY_DAYS,
        visibility_starts_at=now,
        visibility_ends_at=now + timedelta(days=VISIBILITY_DAYS),
        responsibility_accepted_at=now,
    )
    JobCategoryAssignment.objects.bulk_create(
        [
            JobCategoryAssignment(job=job, category_id=item.category_id, role=item.role)
            for item in source.category_assignments.all()
        ]
    )
    JobBenefit.objects.bulk_create(
        [
            JobBenefit(job=job, benefit_id=item.benefit_id, sort_order=item.sort_order)
            for item in source.job_benefits.all()
        ]
    )
    JobSkill.objects.bulk_create(
        [
            JobSkill(job=job, skill_id=item.skill_id, importance=item.importance)
            for item in source.job_skills.all()
        ]
    )
    JobLanguageRequirement.objects.bulk_create(
        [
            JobLanguageRequirement(
                job=job,
                language_id=item.language_id,
                proficiency_level=item.proficiency_level,
                certificate=item.certificate,
                is_required=item.is_required,
                sort_order=item.sort_order,
            )
            for item in source.language_requirements.all()
        ]
    )
    JobWorkSchedule.objects.bulk_create(
        [
            JobWorkSchedule(
                job=job,
                weekday_from=item.weekday_from,
                weekday_to=item.weekday_to,
                start_time=item.start_time,
                end_time=item.end_time,
                is_overnight=item.is_overnight,
                note=item.note,
                sort_order=item.sort_order,
            )
            for item in source.work_schedules.all()
        ]
    )
    if job.work_type != Job.WorkType.REMOTE and (ward := _ward(rnd, company_city(company))):
        JobLocation.objects.create(
            job=job,
            location=ward,
            address_detail=', '.join(company.address.split(',')[:3]),
            **_pin(rnd, ward),
        )
    return job


def _pin(rnd, ward):
    if ward.latitude is None:
        return {'coordinate_precision': JobLocation.Precision.PROVINCE}
    return {
        'latitude': round(ward.latitude + rnd.uniform(-0.006, 0.006), 6),
        'longitude': round(ward.longitude + rnd.uniform(-0.006, 0.006), 6),
        'coordinate_precision': JobLocation.Precision.EXACT,
        'coordinate_source': JobLocation.CoordinateSource.EMPLOYER_PIN,
    }


def companies_needing_jobs(limit=40):
    """Công ty mô phỏng ít tin đang tuyển nhất (ưu tiên để đăng thêm)."""
    active = Q(jobs__status=Job.Status.ACTIVE)
    return list(
        Company.objects.filter(is_showcase=True)
        .annotate(active_jobs=Count('jobs', filter=active))
        .order_by('active_jobs', '?')[:limit]
    )


def bump_engagement(rnd, *, jobs=12):
    """Lượt xem/lượt hiển thị tăng dần trên vài tin đang tuyển như có người lướt xem."""
    ids = list(
        showcase_jobs()
        .filter(status=Job.Status.ACTIVE)
        .order_by('?')
        .values_list('pk', flat=True)[:jobs]
    )
    for pk in ids:
        views = rnd.randint(1, 6)
        Job.objects.filter(pk=pk).update(
            view_count=F('view_count') + views,
            impression_count=F('impression_count') + views * rnd.randint(4, 12),
        )
    return len(ids)
