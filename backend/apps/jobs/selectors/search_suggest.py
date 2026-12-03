"""Grouped autocomplete for the candidate search box (keywords, companies, categories)."""

from difflib import SequenceMatcher

from django.contrib.postgres.search import TrigramWordSimilarity
from django.db.models import Count, Min

from apps.employers.models import Company
from common.db.search import fold_accents, folded_search_q, search_q

from ..models import Job, JobCategory
from .listing import publicly_available_job_filter, suggest_job_search_terms

MAX_QUERY_LENGTH = 100
MAX_COMPANIES = 4
MAX_CATEGORIES = 3
MAX_POPULAR = 8
# pg_trgm word similarity a mistyped keyword must reach to be offered as "did you mean".
DID_YOU_MEAN_MIN_SIMILARITY = 0.4
PHRASE_PUNCTUATION = '()[]{}-/,.:;|+&!?"\''


def _public_jobs():
    return Job.objects.filter(publicly_available_job_filter())


def popular_job_titles(limit=MAX_POPULAR):
    """Titles with the most open jobs (accent-folded duplicates counted together)."""
    rows = (
        _public_jobs()
        .values('title_search')
        .annotate(open_jobs=Count('id'), title=Min('title'))
        .order_by('-open_jobs', 'title_search')[:limit]
    )
    return [{'term': row['title'], 'open_jobs': row['open_jobs']} for row in rows]


def _matching_companies(query):
    """Companies whose name matches and that have open jobs, most openings first."""
    rows = list(
        _public_jobs()
        .filter(folded_search_q('company__company_name_search', query))
        .values('company_id')
        .annotate(open_jobs=Count('id'))
        .order_by('-open_jobs', 'company_id')[:MAX_COMPANIES]
    )
    companies = Company.objects.in_bulk([row['company_id'] for row in rows])
    return [
        {
            'name': companies[row['company_id']].company_name,
            'slug': companies[row['company_id']].slug,
            'logo_url': companies[row['company_id']].logo_url,
            'open_jobs': row['open_jobs'],
        }
        for row in rows
        if row['company_id'] in companies
    ]


def _matching_categories(query):
    """Active categories whose name matches and that have open jobs assigned directly."""
    matched = JobCategory.objects.filter(status=JobCategory.Status.ACTIVE).filter(
        search_q('name', query)
    )
    rows = (
        _public_jobs()
        .filter(category_assignments__category__in=matched)
        .values('category_assignments__category_id', 'category_assignments__category__name')
        .annotate(open_jobs=Count('id', distinct=True))
        .order_by('-open_jobs', 'category_assignments__category__name')[:MAX_CATEGORIES]
    )
    return [
        {
            'id': row['category_assignments__category_id'],
            'name': row['category_assignments__category__name'],
            'open_jobs': row['open_jobs'],
        }
        for row in rows
    ]


def _closest_phrase(title, folded_query):
    """The run of words in ``title`` that reads most like the query ("Kế Toán" for "ketoan")."""
    words = [word.strip(PHRASE_PUNCTUATION) for word in title.split()]
    words = [word for word in words if word]
    longest = min(len(folded_query.split()) + 1, len(words))
    candidates = (
        ' '.join(words[start : start + size])
        for size in range(1, longest + 1)
        for start in range(len(words) - size + 1)
    )
    folded_compact = folded_query.replace(' ', '')
    return max(
        candidates,
        key=lambda phrase: SequenceMatcher(
            None, fold_accents(phrase).replace(' ', ''), folded_compact
        ).ratio(),
        default=title,
    )


def _did_you_mean(query):
    """Closest open job keyword for a query that matched nothing (typo tolerance)."""
    folded_query = fold_accents(query)
    title = (
        _public_jobs()
        .annotate(similarity=TrigramWordSimilarity(folded_query, 'title_search'))
        .filter(similarity__gte=DID_YOU_MEAN_MIN_SIMILARITY)
        .order_by('-similarity', 'title_search')
        .values_list('title', flat=True)
        .first()
    )
    return _closest_phrase(title, folded_query) if title else None


def job_search_suggestions(query, search_by=None):
    """Everything the search dropdown shows for ``query``.

    An empty query returns the popular titles only; a query that matches no
    keyword, company or category offers the closest title instead.
    """
    query = ' '.join((query or '').split())[:MAX_QUERY_LENGTH]
    result = {
        'suggestions': [],
        'companies': [],
        'categories': [],
        'did_you_mean': None,
        'popular': [],
    }
    if not query:
        result['popular'] = popular_job_titles()
        return result

    result['suggestions'] = suggest_job_search_terms(query, search_by)
    result['companies'] = _matching_companies(query)
    result['categories'] = _matching_categories(query)
    if not (result['suggestions'] or result['companies'] or result['categories']):
        result['did_you_mean'] = _did_you_mean(query)
    return result
