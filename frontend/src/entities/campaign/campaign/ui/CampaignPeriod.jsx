import { campaignPeriodLabel } from '../lib/campaign-period'

export default function CampaignPeriod({ campaign, className }) {
  return <span className={className}>{campaignPeriodLabel(campaign)}</span>
}
