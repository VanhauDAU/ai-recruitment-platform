import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { inviteSearchCandidate, searchCandidates } from '../api/candidate-search.api'
import { candidateSearchKeys } from '../api/candidate-search.keys'

/** Ứng viên ẩn danh phù hợp với tin `params.job` (`{ count, page_size, results }`). */
export function useCandidateSearch(params) {
  return useQuery({
    queryKey: candidateSearchKeys.list(params),
    queryFn: () => searchCandidates(params),
    enabled: Boolean(params.job),
    placeholderData: keepPreviousData,
  })
}

/** Mời lần lượt từng ứng viên (giữ giới hạn mời theo giờ của máy chủ); dừng khi bị chặn tần suất. */
async function inviteMany(refs, jobPublicId) {
  let sent = 0
  let error = null
  for (const ref of refs) {
    try {
      await inviteSearchCandidate(ref, jobPublicId)
      sent += 1
    } catch (caught) {
      error = caught
      if (caught?.response?.status === 429) break
    }
  }
  return { sent, failed: refs.length - sent, error }
}

/** Mời kết nối nhiều ứng viên đã chọn; báo số đã gửi và số lỗi. */
export function useInviteCandidates(jobPublicId, { onSettled } = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (refs) => inviteMany(refs, jobPublicId),
    onSuccess: ({ sent, failed, error }) => {
      onSettled?.()
      queryClient.invalidateQueries({ queryKey: candidateSearchKeys.all() })
      if (sent) toast.success(m.employer_workspace_search_bulk_sent({ count: sent }))
      if (failed) toast.error(getApiErrorMessage(error, m.employer_workspace_search_bulk_failed({ count: failed })))
    },
  })
}
