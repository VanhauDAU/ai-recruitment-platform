import { getIntlLocale, m } from '@/shared/config/i18n'

function toDate(value) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh'

export function formatDateTime(value, { dateStyle = 'short', timeZone, fallback = '—' } = {}) {
  const date = toDate(value)
  return date
    ? new Intl.DateTimeFormat(getIntlLocale(), { dateStyle, timeStyle: 'short', timeZone }).format(date)
    : fallback
}

export function formatClockTime(value) {
  const date = toDate(value)
  return date
    ? new Intl.DateTimeFormat(getIntlLocale(), { hour: '2-digit', minute: '2-digit' }).format(date)
    : '—'
}

export function formatElapsed(from, now = Date.now()) {
  const hours = Math.max(0, (now - new Date(from).getTime()) / 36e5)
  if (hours < 1) return m.common_elapsed_under_hour()
  if (hours < 24) return m.common_elapsed_hours({ count: Math.floor(hours) })
  return m.common_elapsed_days({ count: Math.floor(hours / 24) })
}

const pad = (number) => String(number).padStart(2, '0')
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/

export function localDayKey(value) {
  const date = toDate(value)
  if (!date) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function startOfDay(value = new Date()) {
  const match = typeof value === 'string' && DATE_ONLY.exec(value)
  const date = match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : new Date(value)
  date.setHours(0, 0, 0, 0)
  return date
}

export function addDays(value, days) {
  const date = startOfDay(value)
  date.setDate(date.getDate() + days)
  return date
}

export function addYears(value, years) {
  const date = startOfDay(value)
  date.setFullYear(date.getFullYear() + years)
  return date
}

export function daysBetween(from, to) {
  return Math.round((startOfDay(to) - startOfDay(from)) / 864e5)
}

export function formatDayMonthYear(value, { separator = '/', time = false, seconds = false, timeFirst = false } = {}) {
  const date = toDate(value)
  if (!date) return ''
  const day = [pad(date.getDate()), pad(date.getMonth() + 1), date.getFullYear()].join(separator)
  if (!time) return day
  const clock = [date.getHours(), date.getMinutes(), ...(seconds ? [date.getSeconds()] : [])].map(pad).join(':')
  return timeFirst ? `${clock} ${day}` : `${day} ${clock}`
}

export function formatRelativeDay(value, now = new Date()) {
  const date = toDate(value)
  if (!date) return '—'
  const key = localDayKey(date)
  const today = new Date(now)
  if (key === localDayKey(today)) return m.common_day_today()
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (key === localDayKey(yesterday)) return m.common_day_yesterday()
  const weekday = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long' }).format(date)
  const day = new Intl.DateTimeFormat(getIntlLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date)
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${day}`
}

export function formatTimeAgo(value, now = Date.now(), { inSentence = false } = {}) {
  const date = toDate(value)
  if (!date) return '—'
  const seconds = Math.round((date.getTime() - now) / 1000)
  const format = new Intl.RelativeTimeFormat(getIntlLocale(), { numeric: 'auto' })
  const minutes = Math.round(seconds / 60)
  const hours = Math.round(minutes / 60)
  const text = Math.abs(seconds) < 60 ? format.format(0, 'second')
    : Math.abs(minutes) < 60 ? format.format(minutes, 'minute')
      : Math.abs(hours) < 24 ? format.format(hours, 'hour')
        : format.format(Math.round(hours / 24), 'day')
  return inSentence ? text.charAt(0).toLocaleLowerCase(getIntlLocale()) + text.slice(1) : text
}
