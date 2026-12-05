import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { inviteSearchCandidate, searchCandidates } from '../api/candidate-search.api'
import { candidateSearchKeys } from '../api/candidate-search.keys'

export function useCandidateSearch(params) {
  return useQuery({
    queryKey: candidateSearchKeys.list(params),
    queryFn: () => searchCandidates(params),
    enabled: Boolean(params.job),
    placeholderData: keepPreviousData,
  })
}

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
