import { RECRUITER_APPLICATION_STATUS_LABELS } from '@/entities/application/application'
import { CAMPAIGN_STATUS_LABELS } from '@/entities/campaign/campaign'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { localDayKey } from '@/shared/lib/date-time'
import { employerAppPath } from '@/shared/config/portals'

const STATUS_LABELS = {
  campaign: CAMPAIGN_STATUS_LABELS,
  job: {
    draft: m.employer_campaign_jobs_status_draft(),
    pending: m.employer_campaign_activity_job_pending(),
    active: m.employer_campaign_jobs_status_active(),
    closed: m.employer_campaign_jobs_status_closed(),
    rejected: m.employer_campaign_activity_job_rejected(),
  },
  application: RECRUITER_APPLICATION_STATUS_LABELS,
}
const REASON_LABELS = {
  account_status_policy_hold: () => m.employer_campaign_activity_reason_policy_hold(),
  account_resource_review_completed: () => m.employer_campaign_activity_reason_review_completed(),
}
const capitalize = (text) => text.charAt(0).toLocaleUpperCase(getIntlLocale()) + text.slice(1)

/** Gom hoạt động theo ngày địa phương, giữ thứ tự API (mới nhất trước). */
export function groupByDay(activities) {
  const groups = new Map()
  activities.forEach((activity) => {
    const key = localDayKey(activity.occurred_at) || 'unknown'
    if (!groups.has(key)) groups.set(key, { key, occurredAt: activity.occurred_at, activities: [] })
    groups.get(key).activities.push(activity)
  })
  return [...groups.values()]
}

export function statusLabel(group, value, { initial = false } = {}) {
  if (!value) return initial ? m.employer_campaign_activity_initial() : m.employer_campaign_activity_unknown()
  return STATUS_LABELS[group]?.[value] || value
}

export function readableReason(value) {
  if (!value) return ''
  if (REASON_LABELS[value]) return REASON_LABELS[value]()
  return value.includes('_') ? capitalize(value.replaceAll('_', ' ')) : value
}

export function activityText(activity) {
  const metadata = activity.metadata || {}
  if (activity.group === 'job') return metadata.title || m.employer_campaign_activity_job_fallback()
  if (activity.group === 'application') {
    return [metadata.candidate_name, metadata.job_title].filter(Boolean).join(', ') || m.employer_campaign_activity_application_fallback()
  }
  return metadata.label || metadata.name || ''
}

export function activityLink(publicId, activity) {
  if (!activity.subject_public_id) return null
  if (activity.group === 'job') return employerAppPath(`/tin-tuyen-dung/${activity.subject_public_id}`)
  if (activity.group === 'application') {
    return employerAppPath(`/ho-so-ung-tuyen?campaign=${publicId}&application=${activity.subject_public_id}`)
  }
  return null
}
