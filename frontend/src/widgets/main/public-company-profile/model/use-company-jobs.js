import { useQuery } from '@tanstack/react-query'
import { getJobs, jobKeys } from '@/entities/job/job'

export const COMPANY_JOBS_PAGE_SIZE = 10

function apiParams({ category, ...params }) {
  if (!category?.includes(',')) return category ? { ...params, category } : params
  const search = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]))
  category.split(',').forEach((id) => search.append('category', id))
  return search
}

export function useCompanyJobs(companyPublicId, { q = '', location = '', category = '', page = 1 } = {}) {
  const params = {
    company: companyPublicId,
    page,
    page_size: COMPANY_JOBS_PAGE_SIZE,
    ...(q && { search: q }),
    ...(location && { location }),
    ...(category && { category }),
  }
  const query = useQuery({
    queryKey: jobKeys.list(params),
    queryFn: () => getJobs(apiParams(params)),
  })

  return {
    jobs: query.data?.results || [],
    count: query.data?.count || 0,
    isPending: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  }
}
