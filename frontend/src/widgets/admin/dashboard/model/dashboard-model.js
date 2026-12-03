import { adminPath } from '@/shared/config/portals'
import { getIntlLocale } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'

export const DASHBOARD_LINKS = {
  activeJobs: adminPath('/duyet-tin?job_scope=active'),
  heldJobs: adminPath('/duyet-tin?job_scope=held'),
  restrictedCandidates: adminPath('/tai-khoan?status=inactive,banned'),
  restrictedRecruiters: adminPath('/nha-tuyen-dung?status=inactive,banned'),
  knowledgeOverdue: adminPath('/tro-giup?review_due=overdue'),
  recruiters: adminPath('/nha-tuyen-dung'),
  companies: adminPath('/cong-ty'),
  candidates: adminPath('/tai-khoan'),
}

export const ACTIVITY_METRICS = [
  { key: 'applications', label: 'Lượt ứng tuyển', unit: 'lượt ứng tuyển' },
  { key: 'jobs', label: 'Tin đăng mới', unit: 'tin mới' },
  { key: 'candidates', label: 'Ứng viên mới', unit: 'ứng viên mới' },
  { key: 'employers', label: 'NTD mới', unit: 'NTD mới' },
]

const dayFormat = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' })
const shortDayFormat = new Intl.DateTimeFormat(getIntlLocale(), { day: '2-digit', month: '2-digit' })
const longDayFormat = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long', day: '2-digit', month: '2-digit' })
// Intl trả thứ viết thường ("thứ tư"); đứng đầu dòng thì viết hoa chữ đầu.
const capitalize = (text) => text.charAt(0).toLocaleUpperCase() + text.slice(1)
// Ngày "YYYY-MM-DD" của API theo lịch địa phương, không lệch múi giờ như `new Date('YYYY-MM-DD')`.
const parseDay = (value) => new Date(`${value}T00:00:00`)

export const formatToday = (date = new Date()) => capitalize(dayFormat.format(date))
export const formatDayShort = (value) => shortDayFormat.format(parseDay(value))
export const formatDayLong = (value) => capitalize(longDayFormat.format(parseDay(value)))

export const formatPercent = (value) => formatNumber(Number.isFinite(value) ? value : 0, { style: 'percent', maximumFractionDigits: 0 })

export function ratio(part, whole) {
  return whole > 0 ? part / whole : 0
}

/** Relative change; `null` when there is no previous base to compare with. */
export function periodChange({ current = 0, previous = 0 } = {}) {
  if (!previous) return current ? null : 0
  return (current - previous) / previous
}

export function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 11) return 'Chào buổi sáng'
  if (hour < 14) return 'Chào buổi trưa'
  if (hour < 18) return 'Chào buổi chiều'
  return 'Chào buổi tối'
}
