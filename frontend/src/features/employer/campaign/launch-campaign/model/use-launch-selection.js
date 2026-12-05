import { useMutation, useQueryClient } from '@tanstack/react-query'
import { campaignKeys, saveCampaignLaunchSelection } from '@/entities/campaign/campaign'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'

export function useLaunchSelection(campaignId, { onSuccess } = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ publishJobIds, attachJobIds }) => saveCampaignLaunchSelection(campaignId, { publishJobIds, attachJobIds }),
    onSuccess: (data, selection) => {
      queryClient.setQueryData(campaignKeys.launch(campaignId), data)
      queryClient.invalidateQueries({ queryKey: campaignKeys.detail(campaignId) })
      onSuccess?.(data, selection)
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_campaign_select_save_error())),
  })
}
