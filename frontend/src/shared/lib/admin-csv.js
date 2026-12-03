import { m } from '@/shared/config/i18n'
import { MAIN_SITE_DOMAIN } from '@/shared/config/portals'
import { formatDayMonthYear } from '@/shared/lib/date-time'

/** Nhận diện ghi trên mọi bản xuất CSV và bản in. */
export const EXPORT_BRAND = 'ProCV'
export const exportBrandLine = () => `${EXPORT_BRAND} · ${MAIN_SITE_DOMAIN}`

/** Tên trang hiện tại, bỏ hậu tố " | ProCV …" của thẻ title. */
export function currentPageTitle() {
  return document.title.split(' | ')[0].trim() || EXPORT_BRAND
}

const FORMULA_PREFIX = /^[\t\r\n =+\-@]/
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Chữ của một ô khi xuất (CSV và bản in dùng chung): ngày giờ API (ISO) thành "04/12/2026 18:30"
 * theo giờ máy, ngày thuần thành "04/12/2026", đúng/sai thành Có/Không, mảng nối bằng " | ".
 */
export function tableCellText(value) {
  if (value == null) return ''
  if (value instanceof Date || (typeof value === 'string' && ISO_DATE_TIME.test(value))) {
    return formatDayMonthYear(value, { time: true }) || String(value)
  }
  if (typeof value === 'string' && ISO_DATE.test(value)) return value.split('-').reverse().join('/')
  if (typeof value === 'boolean') return value ? m.ui_csv_yes() : m.ui_csv_no()
  if (Array.isArray(value)) return value.filter((item) => item != null && item !== '').join(' | ')
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

/** Giá trị thô của cột `{ key }` hoặc `{ value: (row) => … }`. */
export function columnValue(row, column) {
  return typeof column.value === 'function' ? column.value(row) : row[column.key]
}

export function escapeCsvCell(value) {
  let normalized = tableCellText(value)
  if (typeof value === 'string' && FORMULA_PREFIX.test(normalized)) {
    normalized = `'${normalized}`
  }
  return `"${normalized.replaceAll('"', '""')}"`
}

/**
 * CSV UTF-8 (BOM, CRLF). `preamble`: các dòng đầu một ô (nhận diện, tên danh sách, thời điểm
 * xuất) kèm một dòng trống trước dòng tiêu đề cột.
 */
export function serializeCsv(rows, columns, { preamble = [] } = {}) {
  const intro = preamble.length ? [...preamble.map((line) => escapeCsvCell(line)), ''] : []
  const header = columns.map((column) => escapeCsvCell(column.label)).join(',')
  const body = rows.map((row) => columns.map((column) => escapeCsvCell(columnValue(row, column))).join(','))
  return `\uFEFF${[...intro, header, ...body].join('\r\n')}`
}

/** "tin-tuyen-dung-trang-2-2026-12-04": tên không dấu kèm ngày xuất để các lần xuất không đè nhau. */
export function exportFilename(filename, now = new Date()) {
  const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
  return `${safeFilename(filename)}-${day}`
}

function safeFilename(filename) {
  const normalized = String(filename || 'du-lieu')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return normalized || 'du-lieu'
}

export function downloadCsv({ rows, columns, filename, title }) {
  if (!rows?.length || !columns?.length) return false

  const preamble = title === false ? [] : [
    exportBrandLine(),
    title || currentPageTitle(),
    m.ui_csv_meta({ count: rows.length, time: formatDayMonthYear(new Date(), { time: true }) }),
  ]
  const blob = new Blob([serializeCsv(rows, columns, { preamble })], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${exportFilename(filename)}.csv`
  anchor.style.display = 'none'
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
  return true
}
