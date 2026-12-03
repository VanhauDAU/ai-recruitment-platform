import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSession } from '@/entities/account/session'
import { getCandidateJobRecommendations, getJobs, jobKeys } from '@/entities/job/job'
import useDebouncedValue from '@/shared/hooks/use-debounced-value'
import { getHistory } from './search-history'

export const SUGGESTED_JOBS_LIMIT = 6
// Trùng tham số khối gợi ý trang chủ để dùng lại cache, không gọi AI thêm lần nữa.
const RECOMMENDATION_PARAMS = Object.freeze({ page: 1, page_size: 8 })
export const MATCHING_PATH = '/tai-khoan/viec-lam-phu-hop'

function searchParams(search, by) {
  const params = { page_size: SUGGESTED_JOBS_LIMIT, search }
  if (by !== 'title') params.search_by = by
  return params
}

/**
 * Cột phải của popup, chọn nguồn theo ngữ cảnh:
 * đang gõ → tin khớp từ khóa; ứng viên đăng nhập → gợi ý AI; còn lại → theo lần tìm
 * gần nhất, rồi tin mới nhất. Trả `{ source, jobs, total, query, loading }`.
 */
export default function useSuggestedJobs({ isOpen, keyword, searchBy }) {
  const { isAuthenticated, user } = useSession()
  const query = useDebouncedValue(keyword.trim(), 250)
  const recent = isOpen && !query ? getHistory()[0] : null
  const isCandidate = Boolean(isAuthenticated && user?.role === 'candidate')

  const matches = useQuery({
    queryKey: jobKeys.list(searchParams(query, searchBy)),
    queryFn: () => getJobs(searchParams(query, searchBy)),
    enabled: isOpen && Boolean(query),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
  // Tìm theo tên việc không ra tin (vd. gõ tên công ty) → thử thêm theo cả tên công ty.
  const widen = Boolean(query) && searchBy === 'title' && matches.data?.count === 0 && !matches.isPlaceholderData
  const widerMatches = useQuery({
    queryKey: jobKeys.list(searchParams(query, 'both')),
    queryFn: () => getJobs(searchParams(query, 'both')),
    enabled: isOpen && widen,
    staleTime: 60_000,
  })
  const recommended = useQuery({
    queryKey: jobKeys.candidateRecommendations(RECOMMENDATION_PARAMS),
    queryFn: () => getCandidateJobRecommendations(RECOMMENDATION_PARAMS),
    enabled: isOpen && !query && isCandidate,
    retry: 1,
  })
  const recentMatches = useQuery({
    queryKey: jobKeys.list(searchParams(recent?.q, recent?.by)),
    queryFn: () => getJobs(searchParams(recent.q, recent.by)),
    enabled: isOpen && Boolean(recent),
    staleTime: 60_000,
  })
  const newest = useQuery({
    queryKey: jobKeys.list({ page_size: SUGGESTED_JOBS_LIMIT }),
    queryFn: () => getJobs({ page_size: SUGGESTED_JOBS_LIMIT }),
    enabled: isOpen,
    staleTime: 60_000,
  })

  const list = (data) => data?.results || (Array.isArray(data) ? data : [])
  const aiJobs = recommended.data?.ai_recommendation_enabled === false ? [] : list(recommended.data)
  const candidates = query
    ? [
        { source: 'matches', query: matches, jobs: list(matches.data), total: matches.data?.count },
        { source: 'matches', query: widerMatches, jobs: list(widerMatches.data), total: widerMatches.data?.count, by: 'both', active: widen },
      ]
    : [
        { source: 'ai', query: recommended, jobs: aiJobs, total: recommended.data?.pagination?.total, active: isCandidate },
        { source: 'recent', query: recentMatches, jobs: list(recentMatches.data), total: recentMatches.data?.count, active: Boolean(recent) },
      ]
  for (const candidate of candidates) {
    if (candidate.active === false) continue
    if (candidate.query.isPending && candidate.query.fetchStatus !== 'idle') return { source: candidate.source, jobs: [], loading: true }
    if (candidate.jobs.length) {
      return {
        source: candidate.source,
        jobs: candidate.jobs.slice(0, SUGGESTED_JOBS_LIMIT),
        total: candidate.total ?? candidate.jobs.length,
        query: candidate.source === 'recent' ? recent : { q: query, by: candidate.by ?? searchBy },
        loading: false,
      }
    }
  }
  return { source: 'newest', jobs: list(newest.data).slice(0, SUGGESTED_JOBS_LIMIT), loading: newest.isPending, noMatch: Boolean(query) }
}
