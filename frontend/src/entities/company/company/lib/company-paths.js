export const COMPANY_DIRECTORY_PATH = '/cong-ty'
export const COMPANY_SEARCH_PATH = '/cong-ty/tim-kiem'
export const COMPANY_DETAIL_ROUTE = '/cong-ty/:slug'
export const COMPANY_JOBS_TAB = 'viec-lam'

const MAX_JOB_KEYWORD_LENGTH = 120

function normalizedCompanyName(companyOrName) {
  if (typeof companyOrName === 'string') return companyOrName.trim()
  return (companyOrName?.company_name || companyOrName?.trade_name || '').trim()
}

function companyDirectoryPath(companyOrName) {
  const companyName = normalizedCompanyName(companyOrName)
  if (!companyName) return COMPANY_DIRECTORY_PATH
  return companySearchPath(companyName)
}

export function companySearchPath(keyword) {
  const normalizedKeyword = String(keyword || '').trim()
  if (!normalizedKeyword) return COMPANY_SEARCH_PATH
  return `${COMPANY_SEARCH_PATH}?${new URLSearchParams({ keyword: normalizedKeyword })}`
}

export function companyDetailPath(slugOrCompany, { tab, q, location, category, page } = {}) {
  const slug = String(
    (typeof slugOrCompany === 'string' ? slugOrCompany : slugOrCompany?.slug) || '',
  ).trim()
  if (!slug) return companyDirectoryPath(slugOrCompany)

  const params = new URLSearchParams()
  if (tab === COMPANY_JOBS_TAB) {
    params.set('tab', COMPANY_JOBS_TAB)
    const keyword = String(q || '').trim()
    if (keyword) params.set('q', keyword)
    if (location) params.set('location', String(location))
    if (category) params.set('category', String(category))
    if (page > 1) params.set('page', String(page))
  }
  const query = params.toString()
  return `${COMPANY_DIRECTORY_PATH}/${encodeURIComponent(slug)}${query ? `?${query}` : ''}`
}

export function parseCompanyDetailQuery(searchParams) {
  if (searchParams.get('tab') !== COMPANY_JOBS_TAB) {
    return { tab: '', q: '', location: '', category: '', page: 1 }
  }
  const location = searchParams.get('location') || ''
  const categories = [...new Set((searchParams.get('category') || '').split(',').filter((id) => /^\d+$/.test(id)))]
  const page = Number(searchParams.get('page'))
  return {
    tab: COMPANY_JOBS_TAB,
    q: (searchParams.get('q') || '').trim().slice(0, MAX_JOB_KEYWORD_LENGTH),
    location: /^\d+$/.test(location) ? location : '',
    category: categories.join(','),
    page: Number.isInteger(page) && page > 1 ? page : 1,
  }
}

export function isCompanyDetailPath(pathname) {
  if (pathname === COMPANY_SEARCH_PATH || !pathname.startsWith(`${COMPANY_DIRECTORY_PATH}/`)) {
    return false
  }
  const slug = pathname.slice(COMPANY_DIRECTORY_PATH.length + 1)
  return Boolean(slug) && !slug.includes('/')
}

export function jobCompanyPath(job) {
  return job?.company_slug ? companyDetailPath(job.company_slug) : companyDirectoryPath(job)
}
