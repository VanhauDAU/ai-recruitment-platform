import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  candidatePreferenceKeys, getAiRecommendation, updateAiRecommendation,
} from '@/entities/job/candidate-preferences'
import { jobKeys } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'

/**
 * Đồng ý gợi ý việc làm bằng AI (AI_RECOMMENDATION). Đổi xong thì làm mới danh sách
 * gợi ý: tắt vẫn có danh sách, nhưng không đọc CV.
 */
export function useAiRecommendation({ source = 'account_sidebar' } = {}) {
  const queryClient = useQueryClient()
  const consent = useQuery({ queryKey: candidatePreferenceKeys.aiRecommendation, queryFn: getAiRecommendation })
  const mutation = useMutation({
    mutationFn: (enabled) => updateAiRecommendation({
      enabled,
      source,
      source_path: window.location.pathname,
    }),
    onSuccess: (saved) => {
      queryClient.setQueryData(candidatePreferenceKeys.aiRecommendation, saved)
      queryClient.invalidateQueries({ queryKey: jobKeys.candidateRecommendationsRoot })
      toast.success(saved.enabled ? m.candidate_reco_toggle_on() : m.candidate_reco_toggle_off())
    },
    onError: () => toast.error(m.candidate_reco_toggle_failed()),
  })

  return {
    enabled: Boolean(consent.data?.enabled),
    loading: consent.isPending,
    saving: mutation.isPending,
    setEnabled: (enabled) => mutation.mutateAsync(enabled),
  }
}
