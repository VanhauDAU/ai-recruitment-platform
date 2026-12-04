import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { campaignKeys, createCampaignChannel, deleteCampaignChannel, getCampaignChannels } from '@/entities/campaign/campaign'

export function useCampaignChannels(publicId) {
  return useQuery({
    queryKey: campaignKeys.channels(publicId),
    queryFn: () => getCampaignChannels(publicId),
    enabled: Boolean(publicId),
  })
}

export function useRefreshChannels(publicId) {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: campaignKeys.channels(publicId) })
    queryClient.invalidateQueries({ queryKey: campaignKeys.channelReport(publicId) })
  }
}

export function useChannelMutations(publicId) {
  const refresh = useRefreshChannels(publicId)
  const create = useMutation({
    mutationFn: (payload) => createCampaignChannel(publicId, payload),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (channelId) => deleteCampaignChannel(publicId, channelId),
    onSuccess: refresh,
  })
  return { create, remove }
}
