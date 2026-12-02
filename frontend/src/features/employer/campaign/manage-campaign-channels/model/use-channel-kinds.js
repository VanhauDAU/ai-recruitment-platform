import { useQuery } from '@tanstack/react-query'
import { CAMPAIGN_CHANNEL_KINDS, campaignKeys, getSocialConnections, useSocialNetworks } from '@/entities/campaign/campaign'
import { m } from '@/shared/config/i18n'
import { kindLabel } from '../lib/channel-kinds'

// Gợi ý ngắn cho kênh đăng tay: nơi đăng cụ thể là gì.
const MANUAL_HINTS = {
  facebook_group: () => m.employer_campaign_channel_hint_facebook_group(),
  zalo: () => m.employer_campaign_channel_hint_zalo(),
  tiktok: () => m.employer_campaign_channel_hint_tiktok(),
  email: () => m.employer_campaign_channel_hint_email(),
  website: () => m.employer_campaign_channel_hint_website(),
  qr_offline: () => m.employer_campaign_channel_hint_qr_offline(),
  other: () => m.employer_campaign_channel_hint_other(),
}

/**
 * Loại kênh chia hai nhóm: mạng ProCV tự đăng (kèm tài khoản đã kết nối) và nơi NTD chép bài
 * tự đăng. `auto`: `[{ kind, label, network, account }]`; `manual`: `[{ kind, label, hint }]`.
 */
export function useChannelKinds({ enabled = true } = {}) {
  const networksQuery = useSocialNetworks({ enabled })
  const connectionsQuery = useQuery({ queryKey: campaignKeys.socialConnections, queryFn: getSocialConnections, enabled })
  const networks = networksQuery.data || []
  const connections = connectionsQuery.data || []
  const autoKinds = new Set(networks.map((network) => network.channel_kind))
  return {
    loading: networksQuery.isLoading || connectionsQuery.isLoading,
    auto: networks.map((network) => ({
      kind: network.channel_kind,
      label: kindLabel(network.channel_kind) || network.label,
      network,
      account: connections.find((item) => item.network === network.key && item.status === 'connected'),
    })),
    manual: CAMPAIGN_CHANNEL_KINDS
      .filter((item) => !autoKinds.has(item.value))
      .map((item) => ({ kind: item.value, label: item.label, hint: MANUAL_HINTS[item.value]?.() })),
  }
}
