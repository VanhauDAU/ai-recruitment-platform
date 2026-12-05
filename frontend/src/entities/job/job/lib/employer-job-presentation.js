import { getIntlLocale, m } from '@/shared/config/i18n'
import { employerAppPath, MAIN_PORTAL_URL } from '@/shared/config/portals'
import { addDays, daysBetween, formatDateTime, localDayKey, startOfDay } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { jobDetailPath } from './job-paths'

export const EMPLOYER_JOB_STATUS_FILTERS = [
  { value: '', countKey: 'all', label: m.employer_job_status_all },
  { value: 'active', countKey: 'active', label: m.employer_job_status_active },
  { value: 'hidden', countKey: 'hidden', label: m.employer_job_status_hidden },
  { value: 'draft', countKey: 'draft', label: m.employer_job_status_draft },
  { value: 'expired', countKey: 'expired', label: m.employer_job_status_expired },
  { value: 'closed', countKey: 'closed', label: m.employer_job_status_closed },
]

export function employerJobPath(publicId, suffix = '') {
  return employerAppPath(`/tin-tuyen-dung/${publicId}${suffix}`)
}

export function employerJobApplicationsPath(job, { applicationId, scope } = {}) {
  const params = new URLSearchParams({ job: job.public_id })
  if (scope) params.set('scope', scope)
  if (applicationId) params.set('application', applicationId)
  return employerAppPath(`/ho-so-ung-tuyen?${params}`)
}

export function publicJobUrl(job) {
  if (job?.effective_state !== 'active' || !job.slug) return null
  return `${MAIN_PORTAL_URL.replace(/\/$/, '')}${jobDetailPath(job)}`
}

export function canExtendJob(job, now = Date.now()) {
  return !job.visibility_ends_at || new Date(job.visibility_ends_at).getTime() > now
}

export function applicationSummary(job) {
  return job.application_summary || { total: job.application_count || 0, unviewed: 0, unanswered: 0, by_status: {} }
}

export function jobHiddenReason(job) {
  if (job.effective_state !== 'hidden') return null
  return job.visibility_hold?.label || job.visibility_issues?.[0]?.label || null
}

export function jobHoldTitle(hold) {
  const requested = hold.code === 'changes_requested'
  const headline = requested
    ? m.employer_job_hold_changes_requested()
    : hold.kind === 'account' ? m.employer_job_hold_account_hold() : m.employer_job_hold_admin_hold()
  return [headline, !requested && hold.label, hold.reason_label && m.employer_job_hold_reason({ reason: hold.reason_label })].filter(Boolean).join(' · ')
}

export function jobHoldDescription(hold) {
  if (hold.code === 'changes_requested') {
    return hold.resubmitted_at
      ? m.employer_job_hold_resubmitted_at({ time: formatDateTime(hold.resubmitted_at) })
      : m.employer_job_hold_changes_hint()
  }
  return hold.held_at ? m.employer_job_hold_hidden_since({ time: formatDateTime(hold.held_at) }) : m.employer_job_hold_hidden()
}

export function jobDeadlineMeta(job, now = new Date()) {
  const closesOn = job.closes_on || job.deadline
  const date = closesOn ? formatDate(closesOn) : null
  const windowEnds = Boolean(job.closes_on && job.closes_on !== job.deadline)
  const build = (hint, tone, progress = null) => ({ date, hint, tone, progress, windowEnds })
  if (job.status === 'draft') return build(m.employer_job_list_deadline_not_posted(), 'muted')
  if (job.status === 'closed') return build(m.employer_job_list_deadline_closed(), 'muted')
  if (job.is_expired) return build(m.employer_job_list_deadline_expired(), 'warning')
  if (!closesOn) return build(m.employer_job_list_deadline_unlimited(), 'neutral')

  const daysLeft = daysBetween(now, closesOn)
  const postedAt = job.first_approved_at || job.published_at || job.created_at
  const window = daysBetween(postedAt, closesOn)
  const progress = window > 0
    ? Math.min(100, Math.max(0, Math.round((daysBetween(postedAt, now) / window) * 100)))
    : null
  const tone = daysLeft <= 3 ? 'danger' : daysLeft <= 7 ? 'warning' : 'neutral'
  return build(daysLeft <= 0 ? m.employer_job_list_deadline_today() : m.employer_job_list_deadline_days_left({ days: daysLeft }), tone, progress)
}

export function formatApplyRate(applications, views) {
  if (!views || !applications) return null
  const percent = new Intl.NumberFormat(getIntlLocale(), { maximumFractionDigits: 1 })
  return `${percent.format(Math.min(applications / views, 1) * 100)}%`
}

export function deadlineBounds(job, action, policy, today = new Date()) {
  const start = startOfDay(today)
  const maximumByToday = addDays(start, policy.max_deadline_days)
  const maximumByPublicLifetime = action === 'extend' && job.first_approved_at
    ? addDays(job.first_approved_at, policy.max_public_lifetime_days)
    : maximumByToday
  const maximumByVisibility = job.visibility_ends_at ? startOfDay(job.visibility_ends_at) : maximumByPublicLifetime
  const maximumByPolicy = maximumByPublicLifetime < maximumByToday ? maximumByPublicLifetime : maximumByToday
  const earliest = action === 'extend' && job.deadline ? startOfDay(job.deadline) : start
  const latest = maximumByVisibility < maximumByPolicy ? maximumByVisibility : maximumByPolicy
  return { earliest: localDayKey(earliest), latest: localDayKey(latest) }
}
