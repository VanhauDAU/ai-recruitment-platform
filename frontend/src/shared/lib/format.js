import { getIntlLocale } from '@/shared/config/i18n'

function toDate(value) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const DATE_STYLES = {
  short: { day: '2-digit', month: '2-digit', year: 'numeric' },
  medium: { dateStyle: 'medium' },
  long: { dateStyle: 'long' },
}

export function formatDate(value, { dateStyle = 'short', fallback = '—' } = {}) {
  const date = toDate(value)
  return date ? new Intl.DateTimeFormat(getIntlLocale(), DATE_STYLES[dateStyle] ?? DATE_STYLES.short).format(date) : fallback
}

export function formatNumber(value, { fallback = '—', ...options } = {}) {
  const number = Number(value)
  if (value === null || value === undefined || value === '' || Number.isNaN(number)) return fallback
  return new Intl.NumberFormat(getIntlLocale(), options).format(number)
}

export function formatMoney(value, { currency = 'VND', fallback = '—' } = {}) {
  return formatNumber(value, { fallback, style: 'currency', currency, maximumFractionDigits: 0 })
}

export function initials(name = '', { count = 1 } = {}) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return '?'
  const last = words.at(-1).charAt(0)
  const first = words.length > 1 && count > 1 ? words[0].charAt(0) : ''
  return `${first}${last}`.toLocaleUpperCase()
}
