import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { campaignKeys, createCampaignChannel, deleteCampaignChannel, getCampaignChannels } from '@/entities/campaign/campaign'

export function useCampaignChannels(publicId) {
  return useQuery({
    queryKey: campaignKeys.channels(publicId),
    queryFn: () => getCampaignChannels(publicId),
    enabled: Boolean(publicId),
  })
}

/** Làm mới danh sách kênh và bảng so sánh sau khi kênh đổi. */
export function useRefreshChannels(publicId) {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: campaignKeys.channels(publicId) })
    queryClient.invalidateQueries({ queryKey: campaignKeys.channelReport(publicId) })
  }
}

/** Thêm/xóa kênh; nơi gọi tự báo kết quả (toast) theo ngữ cảnh. */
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
