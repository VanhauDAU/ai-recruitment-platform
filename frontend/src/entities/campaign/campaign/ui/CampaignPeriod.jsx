import { campaignPeriodLabel } from '../lib/campaign-period'

/** Kỳ chạy của chiến dịch dạng chữ. */
export default function CampaignPeriod({ campaign, className }) {
  return <span className={className}>{campaignPeriodLabel(campaign)}</span>
}
