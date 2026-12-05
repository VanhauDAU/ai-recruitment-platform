import { m } from '@/shared/config/i18n'
import { formatDate } from '@/shared/lib/format'

export function campaignPeriodLabel(campaign) {
  const start = formatDate(campaign.start_date, { fallback: '' }) || m.employer_campaign_list_on_launch()
  const end = campaign.is_continuous
    ? m.employer_campaign_list_continuous()
    : formatDate(campaign.target_date, { fallback: '' }) || m.employer_campaign_list_no_end_date()
  return m.employer_campaign_list_period({ start, end })
}
