import api from '@/shared/api/client'
import { m } from '@/shared/config/i18n'
import { isAdminPath } from '@/shared/config/portals'
import { formatDayMonthYear } from '@/shared/lib/date-time'
import { triggerBlobDownload } from '@/shared/lib/download-blob'

export const EXPORT_BRAND = 'ProCV'

export function currentPageTitle() {
  return document.title.split(' | ')[0].trim() || EXPORT_BRAND
}

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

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

export function columnValue(row, column) {
  return typeof column.value === 'function' ? column.value(row) : row[column.key]
}

export function exportFilename(filename, now = new Date()) {
  const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
  return `${safeFilename(filename)}-${day}`
}

function safeFilename(filename) {
  const normalized = String(filename || 'du-lieu')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return normalized || 'du-lieu'
}

function cellValue(value) {
  if (value == null || value === '') return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'boolean' || typeof value === 'string') return value
  if (value instanceof Date) return value.toISOString()
  return tableCellText(value)
}

export function columnKind(column, values) {
  if (column.kind) return column.kind
  const present = values.filter((value) => value != null)
  if (!present.length) return 'text'
  if (present.every((value) => typeof value === 'number')) {
    return present.every(Number.isInteger) ? 'int' : 'number'
  }
  if (present.every((value) => typeof value === 'string' && ISO_DATE_TIME.test(value))) return 'datetime'
  if (present.every((value) => typeof value === 'string' && ISO_DATE.test(value))) return 'date'
  return 'text'
}

export function tableExportPayload({ rows, columns, title, scope }) {
  const matrix = rows.map((row) => columns.map((column) => cellValue(columnValue(row, column))))
  return {
    title: (title || currentPageTitle()).slice(0, 200),
    ...(scope ? { scope: scope.slice(0, 200) } : {}),
    columns: columns.map((column, index) => ({
      label: String(column.label).slice(0, 120),
      kind: columnKind(column, matrix.map((cells) => cells[index])),
    })),
    rows: matrix,
  }
}

export async function downloadTableXlsx({ rows, columns, filename, title, scope }) {
  if (!rows?.length || !columns?.length) return false
  const portal = isAdminPath(window.location.pathname) ? 'admin' : 'employer'
  const { data } = await api.post(
    `/${portal}/dashboard/exports/table/`,
    tableExportPayload({ rows, columns, title, scope }),
    { responseType: 'blob' },
  )
  triggerBlobDownload(data, `${exportFilename(filename)}.xlsx`)
  return true
}
