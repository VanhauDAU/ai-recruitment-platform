import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'

// Trạng thái tin trong báo cáo: tin bị giữ, hết hạn, ẩn theo chiến dịch tạm dừng, rồi trạng thái gốc.
export const JOB_STATUS = {
  draft: { label: () => m.employer_campaign_jobs_status_draft(), tone: 'neutral' },
  active: { label: () => m.employer_campaign_jobs_status_active(), tone: 'success' },
  closed: { label: () => m.employer_campaign_jobs_status_closed(), tone: 'neutral' },
}

/** Nhãn chữ của ô trạng thái (JobStatus) cho Excel, cùng thứ tự ưu tiên. */
export function jobStatusText(job, campaignPaused) {
  if (job.status === 'active' && job.visibility_held) return m.employer_campaign_jobs_hidden()
  if (job.is_expired) return m.employer_campaign_jobs_expired()
  if (campaignPaused && job.status === 'active') return m.employer_campaign_jobs_hidden_by_campaign()
  return JOB_STATUS[job.status]?.label() || job.status
}
export const untitled = (job) => job.title || m.employer_campaign_jobs_untitled_fallback()
export const formatRate = (value) => (value == null ? '—' : `${formatNumber(value, { maximumFractionDigits: 2 })}%`)

