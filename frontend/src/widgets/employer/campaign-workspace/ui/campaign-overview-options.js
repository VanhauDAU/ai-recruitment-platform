import { getLocale, m } from '@/shared/config/i18n'

// Tiếng Việt viết thường nhãn trong câu "Giải thích …"; tiếng Anh giữ nguyên.
export const explainLabel = (label) => m.employer_campaign_explain({
  label: getLocale() === 'vi' ? label.toLowerCase() : label,
})

// Màu theo token trạng thái của design system (đổi theo giao diện sáng/tối).
export const CAMPAIGN_FUNNEL_STAGES = [
  { key: 'submitted', label: () => m.employer_campaign_stage_submitted(), color: 'var(--ds-warning)' },
  { key: 'viewed', label: () => m.employer_campaign_funnel_viewed(), color: 'var(--ds-info)' },
  { key: 'shortlisted', label: () => m.employer_campaign_funnel_shortlisted(), color: 'var(--ds-progress)' },
  { key: 'interviewed', label: () => m.employer_campaign_funnel_interviewed(), color: 'var(--ds-brand)' },
  { key: 'accepted', label: () => m.employer_campaign_funnel_accepted(), color: 'var(--ds-success)' },
  { key: 'rejected', label: () => m.employer_campaign_stage_rejected(), color: 'var(--ds-danger)' },
]

export const CAMPAIGN_PERFORMANCE_METRICS = [
  { key: 'impressions', label: () => m.employer_campaign_perf_impressions(), help: () => m.employer_campaign_perf_impressions_help() },
  { key: 'views', label: () => m.employer_campaign_perf_views(), help: () => m.employer_campaign_perf_views_help() },
  { key: 'applications', label: () => m.employer_campaign_perf_applications(), help: () => m.employer_campaign_perf_applications_help() },
  { key: 'view_rate', label: () => m.employer_campaign_metric_view_rate(), rate: true, help: () => m.employer_campaign_perf_view_rate_help() },
  { key: 'application_rate', label: () => m.employer_campaign_metric_application_rate(), rate: true, help: () => m.employer_campaign_perf_application_rate_help() },
]

export const RANGE_OPTIONS = [
  { value: 7, label: () => m.employer_campaign_range_7() },
  { value: 30, label: () => m.employer_campaign_range_30() },
  { value: 90, label: () => m.employer_campaign_range_90() },
]
