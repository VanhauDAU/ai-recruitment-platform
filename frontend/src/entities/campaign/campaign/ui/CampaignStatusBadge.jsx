import { Badge } from '@/shared/ui/core'
import { CAMPAIGN_STATUS_LABELS, CAMPAIGN_STATUS_TONES } from '../lib/campaign-options'

/** Trạng thái chiến dịch tuyển dụng. */
export default function CampaignStatusBadge({ status, className }) {
  return <Badge tone={CAMPAIGN_STATUS_TONES[status] || 'neutral'} className={className}>{CAMPAIGN_STATUS_LABELS[status] || status}</Badge>
}
