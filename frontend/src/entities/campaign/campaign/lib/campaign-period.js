import { m } from '@/shared/config/i18n'
import { formatDate } from '@/shared/lib/format'

/** Kỳ chạy của chiến dịch: "01/12/2026 đến 31/12/2026", bắt đầu khi kích hoạt, hoặc tuyển liên tục. */
export function campaignPeriodLabel(campaign) {
  const start = formatDate(campaign.start_date, { fallback: '' }) || m.employer_campaign_list_on_launch()
  const end = campaign.is_continuous
    ? m.employer_campaign_list_continuous()
    : formatDate(campaign.target_date, { fallback: '' }) || m.employer_campaign_list_no_end_date()
  return m.employer_campaign_list_period({ start, end })
}
