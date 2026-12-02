import { getIntlLocale } from '@/shared/config/i18n'

function toDate(value) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

// 'short' của Intl cho năm 2 chữ số ("15/11/26"); giao diện luôn hiện đủ năm.
const DATE_STYLES = {
  short: { day: '2-digit', month: '2-digit', year: 'numeric' },
  medium: { dateStyle: 'medium' },
  long: { dateStyle: 'long' },
}

/** "15/11/2026" (short) hoặc "15 thg 11, 2026" (medium); `fallback` khi thiếu. */
export function formatDate(value, { dateStyle = 'short', fallback = '—' } = {}) {
  const date = toDate(value)
  return date ? new Intl.DateTimeFormat(getIntlLocale(), DATE_STYLES[dateStyle] ?? DATE_STYLES.short).format(date) : fallback
}

/** "1.250" theo ngôn ngữ giao diện; `fallback` khi không phải số. */
export function formatNumber(value, { fallback = '—', ...options } = {}) {
  const number = Number(value)
  if (value === null || value === undefined || value === '' || Number.isNaN(number)) return fallback
  return new Intl.NumberFormat(getIntlLocale(), options).format(number)
}

/** "1.500.000 ₫" — tiền VND không có phần lẻ. */
export function formatMoney(value, { currency = 'VND', fallback = '—' } = {}) {
  return formatNumber(value, { fallback, style: 'currency', currency, maximumFractionDigits: 0 })
}

/**
 * Chữ cái cho avatar. Tên tiếng Việt đặt tên riêng ở cuối nên lấy chữ cái của từ cuối
 * ("Nguyễn Văn An" → "A"); `count: 2` lấy thêm chữ cái của từ đầu ("NA").
 */
export function initials(name = '', { count = 1 } = {}) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return '?'
  const last = words.at(-1).charAt(0)
  const first = words.length > 1 && count > 1 ? words[0].charAt(0) : ''
  return `${first}${last}`.toLocaleUpperCase()
}
