import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { getPublicCompany } from '../api/company.api'
import { companyKeys } from '../api/company.keys'
import { preloadCompanyProfileView } from '../ui/company-profile-view-loader'

function isNotFound(error) {
  return error?.response?.status === 404
}

export function usePublicCompany(slug) {
  const query = useQuery({
    queryKey: companyKeys.detail(slug),
    queryFn: ({ signal }) => getPublicCompany(slug, { signal }),
    enabled: Boolean(slug),
    retry: (failureCount, error) => !isNotFound(error) && failureCount < 1,
    staleTime: 60_000,
  })
  const notFound = isNotFound(query.error)

  useEffect(() => {
    preloadCompanyProfileView()
  }, [])

  return {
    profile: query.data ?? null,
    isPending: query.isPending,
    isNotFound: notFound,
    isError: query.isError && !notFound,
    refetch: query.refetch,
  }
}
