import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getJobs, jobKeys } from '@/entities/job/job'
import { toApiParams } from '../lib/job-list-params'

const JOB_LIST_RANKING_SEED = globalThis.crypto?.randomUUID?.()
  ?? `jobs-${Date.now()}-${Math.random().toString(36).slice(2)}`

export default function useJobListData(searchParams) {
  const params = toApiParams(searchParams)
  const query = useQuery({
    queryKey: jobKeys.list(params),
    queryFn: () => getJobs(params),
    placeholderData: keepPreviousData,
  })

  const data = query.data ?? { results: [], count: 0 }
  return {
    data,
    loading: query.isPending || query.isPlaceholderData,
    refreshing: query.isFetching && !query.isPending,
    rankingSeed: JOB_LIST_RANKING_SEED,
    results: Array.isArray(data) ? data : data.results || [],
    count: Array.isArray(data) ? data.length : data.count || 0,
  }
}
