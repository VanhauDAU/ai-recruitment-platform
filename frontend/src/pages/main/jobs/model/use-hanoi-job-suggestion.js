import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { getJobs, jobKeys } from '@/entities/job/job'
import { toApiParams } from '../lib/job-list-params'

export default function useHanoiJobSuggestion(searchParams, provinces, hasSelectedLocation) {
  const hanoi = hasSelectedLocation ? null : provinces.find((province) => province.name.includes('Hà Nội'))
  const params = useMemo(() => {
    if (!hanoi) return null
    const next = toApiParams(searchParams)
    next.delete('page')
    next.append('location', hanoi.id)
    next.set('page_size', '1')
    return next
  }, [hanoi, searchParams])
  const { data } = useQuery({
    queryKey: jobKeys.list(params),
    queryFn: () => getJobs(params),
    enabled: Boolean(hanoi),
    placeholderData: keepPreviousData,
  })

  return hanoi && data ? { id: hanoi.id, count: data.count ?? 0 } : null
}
