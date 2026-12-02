import { getIntlLocale, m } from '@/shared/config/i18n'
import { employerAppPath, MAIN_PORTAL_URL } from '@/shared/config/portals'
import dayjs from '@/shared/lib/dayjs'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { jobDetailPath } from './job-paths'

// Trình bày tin ở các màn quản lý tin của NTD (danh sách, chi tiết, gia hạn).

/**
 * Bộ lọc trạng thái của danh sách tin. `countKey` đọc `status_counts` của
 * GET /api/employer/jobs/ (đếm mọi trạng thái dưới cùng từ khóa, không phụ thuộc tab đang mở).
 */
export const EMPLOYER_JOB_STATUS_FILTERS = [
  { value: '', countKey: 'all', label: m.employer_job_status_all },
  { value: 'active', countKey: 'active', label: m.employer_job_status_active },
  { value: 'hidden', countKey: 'hidden', label: m.employer_job_status_hidden },
  { value: 'draft', countKey: 'draft', label: m.employer_job_status_draft },
  { value: 'expired', countKey: 'expired', label: m.employer_job_status_expired },
  { value: 'closed', countKey: 'closed', label: m.employer_job_status_closed },
]

/** Đường dẫn trong workspace của một tin: chi tiết, `/chinh-sua`… */
export function employerJobPath(publicId, suffix = '') {
  return employerAppPath(`/tin-tuyen-dung/${publicId}${suffix}`)
}

/** Mở màn CV ứng tuyển lọc theo tin, có thể mở sẵn một hồ sơ hoặc một nhóm (`scope`). */
export function employerJobApplicationsPath(job, { applicationId, scope } = {}) {
  const params = new URLSearchParams({ job: job.public_id })
  if (scope) params.set('scope', scope)
  if (applicationId) params.set('application', applicationId)
  return employerAppPath(`/ho-so-ung-tuyen?${params}`)
}

/** Trang công khai chỉ mở được khi ứng viên đang thấy tin. */
export function publicJobUrl(job) {
  if (job?.effective_state !== 'active' || !job.slug) return null
  return `${MAIN_PORTAL_URL.replace(/\/$/, '')}${jobDetailPath(job)}`
}

/** Tin hết hạn còn gia hạn được khi chưa qua ngày hết thời gian hiển thị. */
export function canExtendJob(job, now = Date.now()) {
  return !job.visibility_ends_at || new Date(job.visibility_ends_at).getTime() > now
}

/** Tóm tắt hồ sơ của tin; tin cũ chỉ có `application_count`. */
export function applicationSummary(job) {
  return job.application_summary || { total: job.application_count || 0, unviewed: 0, unanswered: 0, by_status: {} }
}

/** Lý do tin đang bị ẩn (giữ tin hoặc vấn đề đầu tiên) để chủ tin biết cần sửa gì. */
export function jobHiddenReason(job) {
  if (job.effective_state !== 'hidden') return null
  return job.visibility_hold?.label || job.visibility_issues?.[0]?.label || null
}

/** Dòng tiêu đề khi tin bị giữ: ai giữ, nhãn và lý do. */
export function jobHoldTitle(hold) {
  const requested = hold.code === 'changes_requested'
  const headline = requested
    ? m.employer_job_hold_changes_requested()
    : hold.kind === 'account' ? m.employer_job_hold_account_hold() : m.employer_job_hold_admin_hold()
  return [headline, !requested && hold.label, hold.reason_label && m.employer_job_hold_reason({ reason: hold.reason_label })].filter(Boolean).join(' · ')
}

/** Hệ quả của việc giữ tin và bước tiếp theo của chủ tin. */
export function jobHoldDescription(hold) {
  if (hold.code === 'changes_requested') {
    return hold.resubmitted_at
      ? m.employer_job_hold_resubmitted_at({ time: formatDateTime(hold.resubmitted_at) })
      : m.employer_job_hold_changes_hint()
  }
  return hold.held_at ? m.employer_job_hold_hidden_since({ time: formatDateTime(hold.held_at) }) : m.employer_job_hold_hidden()
}

/**
 * Ô hạn nộp của một tin: ngày, đếm ngược và phần thời gian đăng đã trôi qua (chỉ với tin
 * ứng viên còn nộp được). `tone`: neutral | warning | danger | muted (nháp, đã đóng).
 */
export function jobDeadlineMeta(job, now = dayjs()) {
  // `closes_on` là mốc sớm hơn giữa hạn nộp và hết thời gian hiển thị.
  const closesOn = job.closes_on || job.deadline
  const date = closesOn ? formatDate(closesOn) : null
  const windowEnds = Boolean(job.closes_on && job.closes_on !== job.deadline)
  const build = (hint, tone, progress = null) => ({ date, hint, tone, progress, windowEnds })
  if (job.status === 'draft') return build(m.employer_job_list_deadline_not_posted(), 'muted')
  if (job.status === 'closed') return build(m.employer_job_list_deadline_closed(), 'muted')
  if (job.is_expired) return build(m.employer_job_list_deadline_expired(), 'warning')
  if (!closesOn) return build(m.employer_job_list_deadline_unlimited(), 'neutral')

  const today = dayjs(now).startOf('day')
  const deadline = dayjs(closesOn).startOf('day')
  const daysLeft = deadline.diff(today, 'day')
  const postedAt = dayjs(job.first_approved_at || job.published_at || job.created_at).startOf('day')
  const window = deadline.diff(postedAt, 'day')
  const progress = window > 0
    ? Math.min(100, Math.max(0, Math.round((today.diff(postedAt, 'day') / window) * 100)))
    : null
  const tone = daysLeft <= 3 ? 'danger' : daysLeft <= 7 ? 'warning' : 'neutral'
  return build(daysLeft <= 0 ? m.employer_job_list_deadline_today() : m.employer_job_list_deadline_days_left({ days: daysLeft }), tone, progress)
}

/** Tỷ lệ lượt xem thành hồ sơ, vd. "2,5%"; null khi chưa có lượt xem hoặc hồ sơ. */
export function formatApplyRate(applications, views) {
  if (!views || !applications) return null
  const percent = new Intl.NumberFormat(getIntlLocale(), { maximumFractionDigits: 1 })
  return `${percent.format(Math.min(applications / views, 1) * 100)}%`
}

const DATE_KEY = 'YYYY-MM-DD'

/**
 * Khoảng ngày chọn được khi gia hạn hoặc mở lại tin ("YYYY-MM-DD"). Gia hạn không lùi hạn
 * và không vượt thời gian công khai tính từ lần duyệt đầu; cả hai dừng ở ngày hết hiển thị.
 */
export function deadlineBounds(job, action, policy, today = dayjs().startOf('day')) {
  const start = dayjs(today).startOf('day')
  const maximumByToday = start.add(policy.max_deadline_days, 'day')
  const maximumByPublicLifetime = action === 'extend' && job.first_approved_at
    ? dayjs(job.first_approved_at).startOf('day').add(policy.max_public_lifetime_days, 'day')
    : maximumByToday
  const maximumByVisibility = job.visibility_ends_at
    ? dayjs(job.visibility_ends_at).startOf('day')
    : maximumByPublicLifetime
  const maximumByPolicy = maximumByPublicLifetime.isBefore(maximumByToday, 'day') ? maximumByPublicLifetime : maximumByToday
  const earliest = action === 'extend' && job.deadline ? dayjs(job.deadline).startOf('day') : start
  const latest = maximumByVisibility.isBefore(maximumByPolicy, 'day') ? maximumByVisibility : maximumByPolicy
  return { earliest: earliest.format(DATE_KEY), latest: latest.format(DATE_KEY) }
}
