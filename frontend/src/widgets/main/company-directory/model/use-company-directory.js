import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { companyKeys, getPublicCompanies } from '@/entities/company/company'

export function nextCompanyCursor(page) {
  if (!page?.next) return undefined
  try {
    return new URL(page.next, 'http://localhost').searchParams.get('cursor') || undefined
  } catch {
    return undefined
  }
}

function uniqueCompanies(pages) {
  const seen = new Set()
  return pages.flatMap((page) => page?.results || []).filter((company) => {
    if (!company?.public_id || seen.has(company.public_id)) return false
    seen.add(company.public_id)
    return true
  })
}

export function useCompanyDirectory(keyword = '', {
  featuredRequestKey = 0,
  mode = keyword.trim() ? 'search' : 'featured',
} = {}) {
  const normalizedKeyword = keyword.trim()
  const isSearch = mode === 'search'
  const hasSearchKeyword = isSearch && Boolean(normalizedKeyword)
  const featuredQuery = useQuery({
    queryKey: companyKeys.featured(featuredRequestKey),
    queryFn: ({ signal }) => getPublicCompanies({}, { signal }),
    enabled: !isSearch || hasSearchKeyword,
    staleTime: isSearch ? Infinity : 0,
    refetchOnMount: isSearch ? false : 'always',
    refetchOnWindowFocus: false,
  })
  const searchQuery = useInfiniteQuery({
    queryKey: companyKeys.search(normalizedKeyword),
    queryFn: ({ pageParam, signal }) => getPublicCompanies(
      {
        q: normalizedKeyword,
        ...(pageParam ? { cursor: pageParam } : {}),
      },
      { signal },
    ),
    enabled: hasSearchKeyword,
    initialPageParam: null,
    getNextPageParam: nextCompanyCursor,
    staleTime: 60_000,
  })

  const featuredCompanies = useMemo(
    () => uniqueCompanies(featuredQuery.data ? [featuredQuery.data] : []),
    [featuredQuery.data],
  )
  const searchCompanies = useMemo(
    () => uniqueCompanies(searchQuery.data?.pages || []),
    [searchQuery.data],
  )
  const firstSearchPage = searchQuery.data?.pages?.[0]
  const totalCount = Number.isFinite(firstSearchPage?.count)
    ? firstSearchPage.count
    : undefined
  const activeQuery = isSearch ? searchQuery : featuredQuery

  return {
    ...activeQuery,
    companies: isSearch
      ? (hasSearchKeyword ? searchCompanies : [])
      : featuredCompanies,
    fetchNextPage: searchQuery.fetchNextPage,
    featuredCompanies,
    hasNextPage: hasSearchKeyword && searchQuery.hasNextPage,
    hasSearchKeyword,
    isFeaturedError: featuredQuery.isError,
    isFeaturedPending: featuredQuery.isPending,
    isFetchNextPageError: hasSearchKeyword && searchQuery.isFetchNextPageError,
    isFetchingNextPage: hasSearchKeyword && searchQuery.isFetchingNextPage,
    isPending: isSearch && !hasSearchKeyword ? false : activeQuery.isPending,
    isSearch,
    refetchFeatured: featuredQuery.refetch,
    totalCount,
  }
}
