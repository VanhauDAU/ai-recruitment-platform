import api from '@/shared/api/client'
import { m } from '@/shared/config/i18n'
import { isAdminPath } from '@/shared/config/portals'
import { formatDayMonthYear } from '@/shared/lib/date-time'
import { triggerBlobDownload } from '@/shared/lib/download-blob'

/** Nhận diện ghi trên mọi bản xuất Excel và bản in. */
export const EXPORT_BRAND = 'ProCV'

/** Tên trang hiện tại, bỏ hậu tố " | ProCV …" của thẻ title. */
export function currentPageTitle() {
  return document.title.split(' | ')[0].trim() || EXPORT_BRAND
}

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Chữ của một ô trong bản in: ngày giờ API (ISO) thành "04/12/2026 18:30" theo giờ máy,
 * ngày thuần thành "04/12/2026", đúng/sai thành Có/Không, mảng nối bằng " | ".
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

/** "tin-tuyen-dung-trang-2-2026-12-04": tên không dấu kèm ngày xuất để các lần xuất không đè nhau. */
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

/** Giá trị gửi lên máy chủ: số/đúng-sai/ISO giữ nguyên kiểu để Excel định dạng đúng, còn lại là chữ. */
function cellValue(value) {
  if (value == null || value === '') return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'boolean' || typeof value === 'string') return value
  if (value instanceof Date) return value.toISOString()
  return tableCellText(value)
}

/**
 * Kiểu cột cho Excel: cột tự khai `kind` (vd. `money`, `percent`) được giữ; nếu không thì
 * suy từ dữ liệu — toàn số nguyên → `int`, toàn số → `number`, toàn ngày giờ/ngày ISO → `datetime`/`date`.
 */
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

/** Bảng đang hiện → payload của API xuất Excel (`columns` + `rows` cùng thứ tự). */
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

/**
 * Tải tệp Excel có nhận diện ProCV (logo, đơn vị, người xuất, thời điểm, bảng định dạng,
 * thiết lập in A4) của các dòng đang hiện. Máy chủ dựng tệp; cổng quản trị và NTD dùng
 * endpoint riêng của mình.
 */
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
