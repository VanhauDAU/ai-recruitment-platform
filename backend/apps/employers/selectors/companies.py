"""Read-only company queries."""

from django.conf import settings
from django.core.cache import cache
from django.db.models import (
    Case,
    Count,
    Exists,
    IntegerField,
    Max,
    OuterRef,
    Subquery,
    Value,
    When,
)
from django.db.models.functions import Length, Trim

from apps.jobs.models import Job, listing_recency
from common.db.search import folded_search_q, search_q
from common.storage.media import absolute_media_url

from ..models import Company, CompanyIndustry
from ..models.representation import eligible_representatives_queryset

PUBLIC_COMPANY_FIELDS = (
    'id',
    'public_id',
    'slug',
    'company_name',
    'trade_name',
    'logo_url',
    'cover_image_url',
    'description',
    'company_size',
    'business_type',
    'address',
)


def _catalog_companies_queryset():
    """Exclude sparse records created by the retired registration shortcut."""
    has_industry = CompanyIndustry.objects.filter(company_id=OuterRef('pk'))
    return Company.objects.alias(_has_catalog_industry=Exists(has_industry)).exclude(
        tax_code__isnull=True,
        has_no_logo=True,
        has_no_website=True,
        _has_catalog_industry=False,
    )


def legally_represented_companies_queryset():
    eligible_representatives = eligible_representatives_queryset().filter(company_id=OuterRef('pk'))
    return Company.objects.alias(
        _has_eligible_representative=Exists(eligible_representatives),
    ).filter(_has_eligible_representative=True)


def email_company_card(company_public_id):
    """Tên, logo và trang công ty trong email gửi ứng viên; None khi không có người đại diện hợp pháp.

    Công ty chưa xác thực (hoặc đã bị thu hồi xác thực) không được mượn tên
    người gửi hay logo: ai cũng tạo được công ty mang tên một ngân hàng.
    """
    if not company_public_id:
        return None
    company = (
        legally_represented_companies_queryset()
        .filter(public_id=company_public_id)
        .only('company_name', 'logo_url', 'slug')
        .first()
    )
    if company is None:
        return None
    return {
        'name': company.company_name,
        'logo_url': absolute_media_url(company.logo_url),
        'url': f'{settings.FRONTEND_URL.rstrip("/")}{company.public_page_path}',
    }


def email_sender_company_name(company_public_id):
    """Tên công ty đứng tên email gửi ứng viên; rỗng khi không có người đại diện hợp pháp."""
    return (email_company_card(company_public_id) or {}).get('name', '')


def public_company_projection(queryset):
    return queryset.only(*PUBLIC_COMPANY_FIELDS).prefetch_related('industries')


def _featured_company_candidates_queryset():
    has_industry = CompanyIndustry.objects.filter(company_id=OuterRef('pk'))
    return (
        legally_represented_companies_queryset()
        .alias(
            _logo_length=Length(Trim('logo_url')),
            _cover_length=Length(Trim('cover_image_url')),
            _has_industry=Exists(has_industry),
        )
        .filter(
            content_policy_hold=False,
            _logo_length__gt=0,
            _cover_length__gt=0,
            _has_industry=True,
        )
    )


def _featured_public_job_metrics_queryset():
    """Aggregate canonical jobs once for every profile-eligible company.

    Keeping the legal/media candidate set as one semi-join lets PostgreSQL run
    the expensive canonical job predicate once.  A pair of scalar subqueries
    would be expanded again by ``WHERE``/``ORDER BY`` and repeat the same join
    graph for every company before the limit.
    """
    candidate_ids = _featured_company_candidates_queryset().order_by().values('pk')
    return (
        Job.publicly_available_queryset()
        .filter(company_id__in=Subquery(candidate_ids))
        .order_by()
        .values('company_id')
        .annotate(
            active_public_job_count=Count('id', distinct=True),
            latest_public_job_at=Max(listing_recency()),
        )
        .order_by(
            '-active_public_job_count',
            '-latest_public_job_at',
            'company__company_name',
            'company_id',
        )
    )


FEATURED_POOL_CACHE_KEY = 'employers:featured-pool:v1'
FEATURED_POOL_CACHE_SECONDS = 120


def featured_public_companies(*, limit=18):
    """Return the ranked, finite featured pool with one canonical aggregation."""
    if limit < 1:
        return []
    # The ranking aggregate runs the canonical job predicate over every
    # eligible company; the pool barely moves within two minutes.
    metrics = cache.get_or_set(
        f'{FEATURED_POOL_CACHE_KEY}:{limit}',
        lambda: list(_featured_public_job_metrics_queryset()[:limit]),
        FEATURED_POOL_CACHE_SECONDS,
    )
    if not metrics:
        return []

    company_ids = [item['company_id'] for item in metrics]
    companies_by_id = {
        company.pk: company
        for company in public_company_projection(
            Company.objects.filter(pk__in=company_ids),
        )
    }
    ranked_companies = []
    for item in metrics:
        company = companies_by_id.get(item['company_id'])
        if company is None:
            continue
        company.active_public_job_count = item['active_public_job_count']
        company.latest_public_job_at = item['latest_public_job_at']
        ranked_companies.append(company)
    return ranked_companies


def similar_public_companies(company, *, limit=6):
    """Visible companies sharing ``company``'s primary industry, hiring ones first.

    Like the featured pool, one canonical job aggregate over the candidate set
    ranks the hiring companies; a single projection query then fills the
    remaining slots by name. A correlated count would rerun the canonical
    predicate for every company of the industry before the limit.
    """
    primary_industry = CompanyIndustry.objects.filter(company_id=company.pk, is_primary=True)
    candidates = Company.objects.filter(
        content_policy_hold=False,
        company_industries__is_primary=True,
        company_industries__industry_id__in=primary_industry.values('industry_id'),
    ).exclude(pk=company.pk)
    counts = {
        item['company_id']: item['active_public_job_count']
        for item in (
            Job.publicly_available_queryset()
            .filter(company_id__in=Subquery(candidates.order_by().values('pk')))
            .order_by()
            .values('company_id')
            .annotate(active_public_job_count=Count('id', distinct=True))
            .order_by('-active_public_job_count', 'company_id')[:limit]
        )
    }
    ordering = ['company_name', 'id']
    if counts:
        hiring_rank = Case(
            *(
                When(pk=company_id, then=Value(position))
                for position, company_id in enumerate(counts)
            ),
            default=Value(len(counts)),
            output_field=IntegerField(),
        )
        ordering.insert(0, hiring_rank)
    companies = list(public_company_projection(candidates).order_by(*ordering)[:limit])
    for similar in companies:
        similar.active_public_job_count = counts.get(similar.pk, 0)
    return companies


def attach_active_public_job_counts(companies):
    """Attach one grouped canonical count query to an already bounded page."""
    companies = list(companies)
    company_ids = [company.pk for company in companies]
    counts = {}
    if company_ids:
        counts = {
            item['company_id']: item['active_public_job_count']
            for item in (
                Job.publicly_available_queryset()
                .filter(company_id__in=company_ids)
                .order_by()
                .values('company_id')
                .annotate(active_public_job_count=Count('id', distinct=True))
            )
        }
    for company in companies:
        company.active_public_job_count = counts.get(company.pk, 0)
    return companies


def search_companies(text):
    text = (text or '').strip()
    # Không lọc theo trạng thái xác thực: mọi hồ sơ công ty hợp lệ đều có thể
    # được tìm và chọn. Chỉ bỏ placeholder rỗng của luồng đăng ký legacy vì đó
    # không phải một bản ghi catalogue có thể liên kết.
    queryset = _catalog_companies_queryset()
    if text:
        queryset = queryset.filter(
            search_q('company_name', text)
            | search_q('trade_name', text)
            | search_q('tax_code', text)
        )
        ordering = ('company_name', 'id')
    else:
        ordering = ('-created_at', '-id')
    return queryset.prefetch_related('industries').order_by(*ordering)


def public_company_search_queryset(*, query):
    """Return every visible name-matching company in stable cursor order."""
    query = (query or '').strip()
    queryset = Company.objects.filter(content_policy_hold=False)
    if query:
        queryset = queryset.filter(
            folded_search_q('company_name_search', query)
            | folded_search_q('trade_name_search', query)
        )
    return public_company_projection(queryset).order_by('slug')
