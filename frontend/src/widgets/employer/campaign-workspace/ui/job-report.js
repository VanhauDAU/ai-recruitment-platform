import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'

// Trạng thái tin trong báo cáo: tin bị giữ, hết hạn, ẩn theo chiến dịch tạm dừng, rồi trạng thái gốc.
export const JOB_STATUS = {
  draft: { label: () => m.employer_campaign_jobs_status_draft(), tone: 'neutral' },
  active: { label: () => m.employer_campaign_jobs_status_active(), tone: 'success' },
  closed: { label: () => m.employer_campaign_jobs_status_closed(), tone: 'neutral' },
}
export const untitled = (job) => job.title || m.employer_campaign_jobs_untitled_fallback()
export const formatRate = (value) => (value == null ? '—' : `${formatNumber(value, { maximumFractionDigits: 2 })}%`)

