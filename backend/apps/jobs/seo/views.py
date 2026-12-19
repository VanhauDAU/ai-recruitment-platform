"""Search-visible HTML metadata for public job routes."""

from django.views import View

from apps.jobs.domain.listing import PUBLIC_JOB_LIST_CACHE
from apps.jobs.models import Job
from apps.jobs.selectors.seo import job_sitemap_rows, seo_job_by_slug, seo_location_by_slug
from apps.sitecontent.services import resolved_seo_settings, seo_page_title
from common.api.caching import cache_public_get
from common.html.plain_text import html_plain_text
from common.seo import (
    SeoMetadata,
    absolute_url,
    render_seo_shell,
    sitemap_urlset,
    truncate_text,
    xml_response,
)
from common.storage.media import media_url_from_value

EMPLOYMENT_TYPE_SCHEMA = {
    Job.EmploymentType.FULL_TIME: 'FULL_TIME',
    Job.EmploymentType.PART_TIME: 'PART_TIME',
    Job.EmploymentType.CONTRACT: 'CONTRACTOR',
    Job.EmploymentType.SEASONAL: 'TEMPORARY',
    Job.EmploymentType.INTERNSHIP: 'INTERN',
    Job.EmploymentType.FREELANCE: 'CONTRACTOR',
    Job.EmploymentType.WORK_FROM_HOME: 'FULL_TIME',
    Job.EmploymentType.OTHER: 'OTHER',
}


def _metadata(
    request,
    *,
    title,
    description,
    canonical_path,
    image='',
    robots=None,
    structured_data=(),
):
    settings = resolved_seo_settings()
    allow_index = settings['seo_robots_index']
    return SeoMetadata(
        title=seo_page_title(title, settings),
        description=description or settings['seo_default_description'],
        canonical_url=absolute_url(request, canonical_path),
        site_name=settings['site_name'],
        robots=robots or ('index, follow' if allow_index else 'noindex, nofollow'),
        image_url=absolute_url(
            request,
            image or settings['seo_og_image'] or settings['brand_logo_url'],
        ),
        google_site_verification=settings['seo_google_site_verification'],
        structured_data=tuple(structured_data),
    )


def _postal_addresses(job):
    addresses = []
    for workplace in job.job_locations.all():
        location = workplace.location
        region = location.parent if location.parent_id else location
        address = {
            '@type': 'PostalAddress',
            'addressCountry': 'VN',
            'addressRegion': region.name,
        }
        if location.parent_id:
            address['addressLocality'] = location.name
        if workplace.address_detail:
            address['streetAddress'] = workplace.address_detail
        addresses.append({'@type': 'Place', 'address': address})
    return addresses


def _salary(job):
    if job.salary_type == Job.SalaryType.NEGOTIABLE:
        return None
    value = {'@type': 'QuantitativeValue', 'unitText': 'MONTH'}
    if job.salary_min is not None and job.salary_max is not None:
        value.update(
            {
                'minValue': float(job.salary_min),
                'maxValue': float(job.salary_max),
            }
        )
    elif job.salary_min is not None:
        value['value'] = float(job.salary_min)
    elif job.salary_max is not None:
        value['value'] = float(job.salary_max)
    else:
        return None
    return {
        '@type': 'MonetaryAmount',
        'currency': job.currency,
        'value': value,
    }


def _job_posting(request, job, canonical_url):
    company = job.company
    organization = {
        '@type': 'Organization',
        'name': company.company_name,
    }
    if company.website_url:
        organization['sameAs'] = company.website_url
    if company.logo_url:
        organization['logo'] = absolute_url(
            request,
            media_url_from_value(company.logo_url, request=request),
        )

    posting = {
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        'title': job.title,
        'description': html_plain_text(job.description),
        'identifier': {
            '@type': 'PropertyValue',
            'name': company.company_name,
            'value': job.public_id,
        },
        'datePosted': (job.published_at or job.created_at).date().isoformat(),
        'hiringOrganization': organization,
        'employmentType': EMPLOYMENT_TYPE_SCHEMA.get(job.employment_type, 'OTHER'),
        'mainEntityOfPage': canonical_url,
        'url': canonical_url,
    }
    if job.deadline:
        posting['validThrough'] = f'{job.deadline.isoformat()}T23:59:59+07:00'
    if locations := _postal_addresses(job):
        posting['jobLocation'] = locations
    if Job.WorkType.REMOTE in (job.work_types or [job.work_type]):
        posting['jobLocationType'] = 'TELECOMMUTE'
        posting['applicantLocationRequirements'] = {
            '@type': 'Country',
            'name': 'Vietnam',
        }
    if salary := _salary(job):
        posting['baseSalary'] = salary
    return posting


def _breadcrumb(request, job, canonical_url):
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        'itemListElement': [
            {
                '@type': 'ListItem',
                'position': 1,
                'name': 'Trang chủ',
                'item': absolute_url(request, '/'),
            },
            {
                '@type': 'ListItem',
                'position': 2,
                'name': 'Việc làm',
                'item': absolute_url(request, '/viec-lam'),
            },
            {
                '@type': 'ListItem',
                'position': 3,
                'name': job.title,
                'item': canonical_url,
            },
        ],
    }


def _job_title(job):
    """Khớp `buildJobDetailTitle` của frontend: "Tuyển <vị trí> - <công ty>"."""
    position = job.title.strip()
    heading = position if position.lower().startswith('tuyển ') else f'Tuyển {position}'
    return f'{heading} - {job.company.company_name}'


class JobListSeoShellView(View):
    def get(self, request, location_slug=None):
        title = 'Tuyển dụng việc làm mới nhất'
        description = (
            'Tìm kiếm việc làm mới nhất, lọc theo ngành nghề, địa điểm và kinh nghiệm trên ProCV.'
        )
        canonical_path = '/viec-lam'
        if location_slug:
            location = seo_location_by_slug(location_slug)
            if not location:
                canonical_path = f'/viec-lam/tai/{location_slug}'
                return render_seo_shell(
                    request,
                    _metadata(
                        request,
                        title='Địa điểm không tồn tại',
                        description='Địa điểm tìm việc không tồn tại hoặc chưa được hỗ trợ.',
                        canonical_path=canonical_path,
                        robots='noindex, nofollow',
                    ),
                    status=404,
                )
            title = f'Tuyển dụng việc làm tại {location.name} mới nhất'
            description = (
                f'Tìm việc làm mới nhất tại {location.name}, cập nhật từ các nhà tuyển dụng.'
            )
            canonical_path = f'/viec-lam/tai/{location.slug}'
        return render_seo_shell(
            request,
            _metadata(
                request,
                title=title,
                description=description,
                canonical_path=canonical_path,
            ),
        )


class NearbyJobsSeoShellView(View):
    """/viec-lam-gan-ban: static metadata, results depend on the visitor's location."""

    def get(self, request):
        return render_seo_shell(
            request,
            _metadata(
                request,
                title='Việc làm gần tôi',
                description=(
                    'Tìm việc làm gần nhà hoặc gần vị trí hiện tại trên bản đồ, chọn bán kính '
                    '3–50 km và lọc theo ngành nghề, mức lương trên ProCV.'
                ),
                canonical_path='/viec-lam-gan-ban',
            ),
        )


@cache_public_get(60, version_key=PUBLIC_JOB_LIST_CACHE, browser_cache=False)
class JobDetailSeoShellView(View):
    def get(self, request, slug, company_slug=None):
        job = seo_job_by_slug(slug)
        canonical_path = f'/viec-lam/{slug}'
        if not job:
            return render_seo_shell(
                request,
                _metadata(
                    request,
                    title='Không tìm thấy tin tuyển dụng',
                    description='Tin tuyển dụng không tồn tại hoặc đã hết hạn.',
                    canonical_path=canonical_path,
                    robots='noindex, nofollow',
                ),
                status=404,
            )

        canonical_path = f'/viec-lam/{job.slug}'
        canonical_url = absolute_url(request, canonical_path)
        plain_description = html_plain_text(job.description)
        description = truncate_text(
            f'Tuyển {job.title} tại {job.company.company_name}. {plain_description}'
        )
        logo = media_url_from_value(job.company.logo_url, request=request)
        # Tin của công ty mô phỏng (apps.showcase) không đưa lên Google for Jobs: không có
        # JSON-LD JobPosting và noindex, để người tìm việc thật không nộp vào tin không có thật.
        simulated = job.company.is_showcase
        structured_data = (
            *(() if simulated else (_job_posting(request, job, canonical_url),)),
            _breadcrumb(request, job, canonical_url),
        )
        return render_seo_shell(
            request,
            _metadata(
                request,
                title=_job_title(job),
                description=description,
                canonical_path=canonical_path,
                image=logo,
                structured_data=structured_data,
                robots='noindex, follow' if simulated else None,
            ),
        )


@cache_public_get()
class JobSitemapView(View):
    def get(self, request):
        items = (
            {
                'loc': absolute_url(request, f'/viec-lam/{slug}'),
                'lastmod': updated_at.date().isoformat(),
            }
            for slug, updated_at in job_sitemap_rows()
        )
        return xml_response(sitemap_urlset(items))
