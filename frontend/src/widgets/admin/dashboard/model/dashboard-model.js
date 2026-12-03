import { adminPath } from '@/shared/config/portals'
import { getIntlLocale, getLocale, m } from '@/shared/config/i18n'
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
  company: (publicId) => adminPath(`/cong-ty/${publicId}`),
}

export const ACTIVITY_METRICS = [
  { key: 'applications', label: 'Lượt ứng tuyển', unit: 'lượt ứng tuyển' },
  { key: 'views', label: m.admin_dash_kpi_views(), unit: m.admin_dash_metric_views_unit() },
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

/** Tỷ lệ hồ sơ trên lượt xem tin của cả kỳ, và chuỗi theo ngày cho sparkline. */
export function conversion(kpis, activity) {
  const rate = (applications, views) => (views > 0 ? applications / views : 0)
  return {
    current: rate(kpis.applications?.current, kpis.views?.current),
    previous: rate(kpis.applications?.previous, kpis.views?.previous),
    series: activity.map((row) => rate(row.applications, row.views)),
  }
}

// "Thành phố Hà Nội" → "Hà Nội": tên tỉnh đủ phân biệt, nhãn biểu đồ ngắn hơn.
export const shortProvince = (name = '') => name.replace(/^(Thành phố|Tỉnh)\s+/i, '')

const million = (range) => m.admin_dash_salary_million({ range })
export const SALARY_BANDS = [
  { key: 'u10', label: m.admin_dash_salary_under({ amount: 10 }), full: million(m.admin_dash_salary_under({ amount: 10 })) },
  ...['10-15', '15-20', '20-30', '30-50'].map((key) => ({ key, label: key.replace('-', '–'), full: million(key.replace('-', '–')) })),
  { key: 'o50', label: m.admin_dash_salary_over({ amount: 50 }), full: million(m.admin_dash_salary_over({ amount: 50 })) },
  { key: 'negotiable', label: m.job_salary_negotiable(), full: m.job_salary_negotiable() },
]

// Thứ theo ISO của API (1 = thứ Hai … 7 = Chủ nhật); 01/01/2024 là thứ Hai.
const weekdayLong = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long' })
// Tiếng Việt dạng hẹp là "T2"…"CN"; tiếng Anh dạng hẹp chỉ một chữ nên dùng dạng ngắn.
const weekdayShort = new Intl.DateTimeFormat(getIntlLocale(), { weekday: getLocale() === 'vi' ? 'narrow' : 'short' })
export const WEEKDAYS = Array.from({ length: 7 }, (_, index) => {
  const date = new Date(2024, 0, 1 + index)
  return { value: index + 1, short: weekdayShort.format(date), long: capitalize(weekdayLong.format(date)) }
})

export const formatHourRange = (hour) => m.admin_dash_hour_range({ from: hour, to: hour + 1 })

/** Lưới 7×24 từ các ô có số liệu, kèm ô cao điểm, ngày đông nhất và tỷ lệ trong giờ hành chính. */
export function hourGrid(cells = []) {
  const grid = WEEKDAYS.map(() => Array(24).fill(0))
  cells.forEach(({ weekday, hour, count }) => { grid[weekday - 1][hour] = count })
  const total = cells.reduce((sum, cell) => sum + cell.count, 0)
  const peak = cells.reduce((best, cell) => (cell.count > (best?.count ?? 0) ? cell : best), null)
  const byDay = grid.map((row) => row.reduce((sum, value) => sum + value, 0))
  const busiestDay = byDay.indexOf(Math.max(...byDay)) + 1
  const office = grid.slice(0, 5).reduce((sum, row) => sum + row.slice(8, 17).reduce((a, b) => a + b, 0), 0)
  return { grid, total, max: peak?.count ?? 0, peak, busiestDay, officeShare: ratio(office, total) }
}
