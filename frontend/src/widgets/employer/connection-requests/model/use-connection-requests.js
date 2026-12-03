import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { campaignKeys, getCampaignOptions } from '@/entities/campaign/campaign'
import { useListParams } from '@/shared/hooks/use-list-params'
import { resolveDateRange } from '@/shared/ui/core'
import { connectionRequestKeys, getConnectionInvitations } from '../api/connection-requests.api'

export const PAGE_SIZE = 20
export const CONNECTION_STATUSES = ['pending', 'accepted', 'declined']

/**
 * Bộ lọc trên URL và dữ liệu của trang yêu cầu kết nối: chiến dịch, trạng thái, thời gian gửi
 * (`time` là mốc; `from`/`to` chỉ khi tự chọn). Mốc tương đối đổi ra ngày lúc gọi API nên
 * link chia sẻ "7 ngày qua" luôn tính theo hôm nay.
 */
export default function useConnectionRequests() {
  const list = useListParams({ keys: ['campaign', 'status', 'time', 'from', 'to'], searchKey: null })
  const { filters, page } = list
  const dateRange = useMemo(
    () => ({ preset: filters.time || 'all', from: filters.from, to: filters.to }),
    [filters.time, filters.from, filters.to],
  )
  const params = useMemo(() => {
    const { from, to } = resolveDateRange(dateRange)
    return Object.fromEntries(Object.entries({
      campaign: filters.campaign,
      status: CONNECTION_STATUSES.includes(filters.status) ? filters.status : '',
      invited_from: from,
      invited_to: to,
      page: page > 1 ? page : '',
      page_size: PAGE_SIZE,
    }).filter(([, value]) => value))
  }, [dateRange, filters.campaign, filters.status, page])

  const query = useQuery({
    queryKey: connectionRequestKeys.list(params),
    queryFn: () => getConnectionInvitations(params),
    placeholderData: keepPreviousData,
  })
  const campaignsQuery = useQuery({ queryKey: campaignKeys.options, queryFn: getCampaignOptions, staleTime: 60_000 })
  const campaignOptions = useMemo(
    () => (Array.isArray(campaignsQuery.data) ? campaignsQuery.data : []).map((item) => ({ value: item.public_id, label: item.name })),
    [campaignsQuery.data],
  )

  return {
    query,
    filters,
    page,
    dateRange,
    campaignOptions,
    campaignOptionsLoading: campaignsQuery.isPending,
    hasFilters: list.hasFilters,
    clearFilters: list.clear,
    setPage: list.setPage,
    setFilter: (key, value) => list.set({ [key]: value }),
    setDateRange: (next) => {
      const custom = next.preset === 'custom'
      list.set({ time: next.preset === 'all' ? '' : next.preset, from: custom ? next.from : '', to: custom ? next.to : '' })
    },
  }
}
