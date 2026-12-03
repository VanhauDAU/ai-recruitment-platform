import { m } from '@/shared/config/i18n'
import { formatMoney, formatNumber } from '@/shared/lib/format'

// Nhãn enum của hồ sơ ứng viên; giữ khớp TextChoices ở `backend/apps/candidates/models/profile.py`.
const JOB_SEARCH_LABELS = {
  open_to_work: m.admin_candidate_search_open,
  casually_looking: m.admin_candidate_search_casual,
  not_looking: m.admin_candidate_search_not_looking,
}
const JOB_SEARCH_TONES = { open_to_work: 'success', casually_looking: 'info', not_looking: 'neutral' }
const WORK_TYPE_LABELS = {
  onsite: m.job_work_type_onsite,
  remote: m.job_work_type_remote,
  hybrid: m.job_work_type_hybrid,
}
const EXPERIENCE_LEVEL_LABELS = {
  no_experience: m.admin_candidate_no_experience,
  under_1: m.job_experience_under_1,
  over_5: m.job_experience_over_5,
}

const filled = (value) => value !== null && value !== undefined && value !== ''

export const jobSearchStatus = (value) => (
  value ? { label: JOB_SEARCH_LABELS[value]?.() ?? value, tone: JOB_SEARCH_TONES[value] ?? 'neutral' } : null
)

export const workTypeLabel = (value) => (value ? WORK_TYPE_LABELS[value]?.() ?? value : '')

export function experienceLevelLabel(value) {
  if (!value) return ''
  if (EXPERIENCE_LEVEL_LABELS[value]) return EXPERIENCE_LEVEL_LABELS[value]()
  return /^\d+$/.test(value) ? m.job_experience_years({ count: value }) : value
}

/** Số năm kinh nghiệm trên hồ sơ (mặc định 0 khi chưa khai); rơi về mức kinh nghiệm của nhu cầu tìm việc. */
export function experienceText(profile) {
  const years = Number(profile?.experience_years)
  if (years > 0) return m.job_experience_years({ count: formatNumber(years) })
  return experienceLevelLabel(profile?.job_preference?.experience_level)
}

/** Lương mong muốn: tiêu chí có cấu trúc trước, khoảng lương khai trên hồ sơ sau. */
export function salaryText(profile) {
  const desired = profile?.job_preference?.desired_salary_vnd
  if (desired) return formatMoney(desired)
  const min = filled(profile?.expected_salary_min) ? formatMoney(profile.expected_salary_min) : ''
  const max = filled(profile?.expected_salary_max) ? formatMoney(profile.expected_salary_max) : ''
  if (min && max) return `${min} – ${max}`
  if (min) return m.admin_candidate_salary_from({ amount: min })
  if (max) return m.admin_candidate_salary_to({ amount: max })
  return ''
}

const names = (items) => (items || []).map((item) => item?.name).filter(Boolean).join(', ')

export const desiredPositionText = (profile) => (
  [profile?.desired_position, profile?.job_preference?.desired_position_other].filter(Boolean).join(', ')
)
export const specializationsText = (profile) => names(profile?.job_preference?.desired_specializations)
export const locationText = (profile) => names(profile?.job_preference?.preferred_provinces) || profile?.preferred_location || ''

export function relocateText(value) {
  if (value === null || value === undefined) return ''
  return value ? m.admin_candidate_yes() : m.admin_candidate_no()
}
