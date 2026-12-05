import { useQuery } from '@tanstack/react-query'
import { getSocialNetworks } from '../api/campaign.api'
import { campaignKeys } from '../api/campaign.keys'

export function useSocialNetworks({ enabled = true } = {}) {
  return useQuery({ queryKey: campaignKeys.socialNetworks, queryFn: getSocialNetworks, staleTime: Infinity, enabled })
}

export const networkForKind = (networks = [], kind) => networks.find((network) => network.channel_kind === kind)
