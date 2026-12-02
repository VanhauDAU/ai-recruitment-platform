// Ngày trên trang lịch tính theo giờ máy người dùng (NTD ở Việt Nam); server lọc theo ngày
// lịch Việt Nam nên hai bên trùng nhau với người dùng trong nước.
const pad = (number) => String(number).padStart(2, '0')

export const RANGES = ['today', 'week', 'month', 'next30']

export function dayKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function parseDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '')
  if (!match) return null
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? null : date
}

export function addDays(date, days) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

/** Monday of the week of `date` (Vietnamese weeks start on Monday). */
export function startOfWeek(date) {
  return addDays(new Date(date.getFullYear(), date.getMonth(), date.getDate()), -((date.getDay() + 6) % 7))
}

/** `{ from, to }` (inclusive days) of a list range; `custom` uses its own days. */
export function listRange(range, { from, to, today = new Date() } = {}) {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (range === 'custom') {
    const start = parseDay(from) || day
    const end = parseDay(to) || start
    return { from: start, to: end < start ? start : end }
  }
  if (range === 'today') return { from: day, to: day }
  if (range === 'week') {
    const monday = startOfWeek(day)
    return { from: monday, to: addDays(monday, 6) }
  }
  if (range === 'month') return { from: new Date(day.getFullYear(), day.getMonth(), 1), to: new Date(day.getFullYear(), day.getMonth() + 1, 0) }
  return { from: day, to: addDays(day, 29) }
}

/** `YYYY-MM` → first day of that month (current month when invalid). */
export function parseMonth(value, today = new Date()) {
  const match = /^(\d{4})-(\d{2})$/.exec(value || '')
  if (!match) return new Date(today.getFullYear(), today.getMonth(), 1)
  return new Date(Number(match[1]), Number(match[2]) - 1, 1)
}

export function monthKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

/** The 5–6 full weeks (Monday → Sunday) that show `month`; each day knows if it is outside. */
export function monthGrid(month) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0)
  const start = startOfWeek(first)
  const end = addDays(startOfWeek(last), 6)
  const days = []
  for (let day = start; day <= end; day = addDays(day, 1)) {
    days.push({ date: day, key: dayKey(day), outside: day.getMonth() !== month.getMonth() })
  }
  return days
}

/** Interviews grouped by local day, in time order: `[{ key, date, items }]`. */
export function groupByDay(interviews = []) {
  const groups = new Map()
  for (const interview of [...interviews].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))) {
    const date = new Date(interview.starts_at)
    const key = dayKey(date)
    if (!groups.has(key)) groups.set(key, { key, date: new Date(date.getFullYear(), date.getMonth(), date.getDate()), items: [] })
    groups.get(key).items.push(interview)
  }
  return [...groups.values()]
}
