import { toDateKey } from '@/shared/ui/core'

const DAY_MS = 86_400_000
const dayNumber = (key) => {
  const [year, month, day] = key.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / DAY_MS
}

/** Giá trị form từ chiến dịch; ngày giữ dạng "YYYY-MM-DD" như API. */
export function campaignInfoValues(campaign) {
  return {
    name: campaign.name || '',
    description: campaign.description || '',
    landing_intro: campaign.landing_intro || '',
    landing_enabled: campaign.landing_enabled !== false,
    start_date: campaign.start_date || '',
    target_date: campaign.target_date || '',
    is_continuous: Boolean(campaign.is_continuous),
    budget_min: campaign.budget_min ?? null,
    budget_max: campaign.budget_max ?? null,
    budget_source: campaign.budget_source || 'company',
  }
}

export function campaignInfoPayload(values) {
  return {
    ...values,
    name: values.name.trim(),
    description: (values.description || '').trim(),
    landing_intro: (values.landing_intro || '').trim(),
    start_date: values.start_date || null,
    target_date: values.is_continuous ? null : values.target_date || null,
  }
}

/** Số ngày chạy dự kiến (tính cả hai đầu); chưa có ngày bắt đầu thì tính từ hôm nay. */
export function campaignRunDays({ start_date: start, target_date: end, is_continuous: continuous }, today = toDateKey(new Date())) {
  if (continuous || !end) return null
  return dayNumber(end) - dayNumber(start || today) + 1
}
