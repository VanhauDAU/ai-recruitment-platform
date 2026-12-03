import { useQuery } from '@tanstack/react-query'
import { getCandidateJobPreferences } from '@/entities/job/candidate-preferences'
import { getJobs, jobKeys } from '@/entities/job/job'
import { useSession } from '@/entities/account/session'
import { SUGGESTION_LIMIT, buildInterestedJobTiers } from '../lib/interested-jobs-tiers'

const EMPTY = []

async function loadInterestedJobs({ isCandidate, categoryKey, locationKey }) {
  let preference = null
  if (isCandidate) {
    try {
      preference = await getCandidateJobPreferences()
    } catch {
      // Không đọc được nhu cầu -> rơi về bộ lọc trên URL như khách.
    }
  }
  const tiers = buildInterestedJobTiers({
    preference,
    selectedCategories: categoryKey ? categoryKey.split(',') : [],
    selectedLocations: locationKey ? locationKey.split(',') : [],
  })
  const collected = []
  const seen = new Set()
  try {
    for (const params of tiers) {
      if (collected.length >= SUGGESTION_LIMIT) break
      const data = await getJobs(params)
      for (const job of data.results || data) {
        if (collected.length >= SUGGESTION_LIMIT) break
        if (!seen.has(job.public_id)) {
          seen.add(job.public_id)
          collected.push(job)
        }
      }
    }
  } catch {
    // Giữ những gì đã gom được; rỗng thì khối gợi ý tự ẩn.
  }
  return collected
}

// Gom đủ SUGGESTION_LIMIT việc gợi ý bằng cách gọi lần lượt các tầng nới lỏng
// (xem interested-jobs-tiers), khử trùng lặp theo public_id. Lỗi mạng thì trả
// danh sách rỗng để khối gợi ý tự ẩn thay vì hiện thông báo lỗi.
export default function useInterestedJobs({ selectedCategories, selectedLocations }) {
  const { isAuthenticated, user } = useSession()
  const isCandidate = isAuthenticated && user?.role === 'candidate'
  const scope = { isCandidate, categoryKey: selectedCategories.join(','), locationKey: selectedLocations.join(',') }
  const query = useQuery({
    queryKey: jobKeys.interested(scope),
    queryFn: () => loadInterestedJobs(scope),
  })

  return { jobs: query.data ?? EMPTY, loading: query.isPending }
}
