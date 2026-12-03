import { m } from '@/shared/config/i18n'
import { MAIN_SITE_DOMAIN } from '@/shared/config/portals'
import { columnValue, currentPageTitle, EXPORT_BRAND, tableCellText } from '@/shared/lib/table-export'
import { formatDayMonthYear } from '@/shared/lib/date-time'

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char])

// Bảng nhiều cột in khổ ngang để không phải bẻ chữ từng ô.
const LANDSCAPE_FROM = 6
const LOGO_PATH = '/images/logo/logo-full.webp'
const BRAND_FALLBACK = '#00b14f'
// Chờ logo tải tối đa chừng này trước khi mở hộp thoại in.
const LOGO_WAIT_MS = 1500

function brandColor() {
  return getComputedStyle(document.documentElement).getPropertyValue('--ds-brand').trim() || BRAND_FALLBACK
}

function documentStyles({ landscape, footer, brand }) {
  const pageText = 'font: 9px system-ui, sans-serif; color: #6b7280;'
  return `
@page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 12mm 10mm 14mm;
  @bottom-left { content: ${JSON.stringify(footer)}; ${pageText} }
  @bottom-right { content: counter(page) " / " counter(pages); ${pageText} } }
* { box-sizing: border-box; }
body { margin: 0; color: #111827; font: 11px/1.45 "Be Vietnam Pro", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.brandbar { display: flex; align-items: center; justify-content: space-between; gap: 16px;
  padding-bottom: 8px; border-bottom: 2.5px solid ${brand}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.brandbar img { display: block; height: 26px; width: auto; }
.brandbar .logo-text { font-size: 18px; font-weight: 700; color: ${brand}; }
.site { color: #4b5563; font-size: 10px; font-weight: 600; }
header { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin: 12px 0 10px; }
h1 { margin: 0; font-size: 17px; line-height: 1.3; }
.meta { margin: 0; color: #4b5563; font-size: 10px; text-align: right; white-space: nowrap; }
table { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
th { padding: 6px 8px; border-bottom: 1.5px solid #9ca3af; background: #f3f4f6; font-weight: 600; text-align: left;
  vertical-align: bottom; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
td { padding: 5px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; overflow-wrap: anywhere; }
tr { break-inside: avoid; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.empty { color: #9ca3af; }
`
}

function documentHtml({ title, rows, columns }) {
  const landscape = columns.length >= LANDSCAPE_FROM
  // Cột mà mọi giá trị có mặt đều là số thì căn phải cả tiêu đề lẫn ô.
  const numeric = columns.map((column) => rows.every((row) => {
    const value = columnValue(row, column)
    return value == null || value === '' || typeof value === 'number'
  }) && rows.some((row) => typeof columnValue(row, column) === 'number'))
  const head = columns.map((column, index) => `<th${numeric[index] ? ' class="num"' : ''}>${escapeHtml(column.label)}</th>`).join('')
  const body = rows.map((row) => `<tr>${columns.map((column, index) => {
    const value = columnValue(row, column)
    const text = tableCellText(value)
    if (!text) return '<td class="empty">—</td>'
    return `<td${numeric[index] ? ' class="num"' : ''}>${escapeHtml(text)}</td>`
  }).join('')}</tr>`).join('')
  const meta = m.ui_print_meta({ count: rows.length, time: formatDayMonthYear(new Date(), { time: true }) })
  const footer = m.ui_print_footer({ brand: EXPORT_BRAND, site: MAIN_SITE_DOMAIN })
  const logo = `${window.location.origin}${LOGO_PATH}`
  return `<!doctype html><html lang="${escapeHtml(document.documentElement.lang || 'vi')}"><head><meta charset="utf-8">
<title>${escapeHtml(title)} | ${EXPORT_BRAND}</title><style>${documentStyles({ landscape, footer, brand: brandColor() })}</style></head><body>
<div class="brandbar"><img src="${escapeHtml(logo)}" alt="${EXPORT_BRAND}"><span class="site">${escapeHtml(MAIN_SITE_DOMAIN)}</span></div>
<header><h1>${escapeHtml(title)}</h1><p class="meta">${escapeHtml(meta)}</p></header>
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`
}

function whenLogoReady(frameDocument) {
  const logo = frameDocument.querySelector('.brandbar img')
  if (!logo || logo.complete) return Promise.resolve()
  return new Promise((resolve) => {
    logo.addEventListener('load', resolve, { once: true })
    // Logo lỗi thì thay bằng chữ để bản in vẫn có nhận diện.
    logo.addEventListener('error', () => {
      logo.replaceWith(Object.assign(frameDocument.createElement('span'), { className: 'logo-text', textContent: EXPORT_BRAND }))
      resolve()
    }, { once: true })
    setTimeout(resolve, LOGO_WAIT_MS)
  })
}

/**
 * In danh sách thành một tài liệu riêng thay vì in cả khung ứng dụng: dải nhận diện ProCV (logo,
 * tên miền), tiêu đề, thời điểm in, số dòng, bảng; chân mỗi trang ghi nguồn và số trang. Dựng
 * trong iframe ẩn, chờ logo tải rồi gọi hộp thoại in của trình duyệt. Cột như Excel.
 */
export function printTable({ title = currentPageTitle(), rows, columns }) {
  if (!rows?.length || !columns?.length) return false
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.append(frame)
  const frameDocument = frame.contentDocument
  frameDocument.open()
  frameDocument.write(documentHtml({ title, rows, columns }))
  frameDocument.close()
  const view = frame.contentWindow
  // Gỡ iframe sau khi hộp thoại in đóng; hẹn giờ dự phòng cho trình duyệt không bắn afterprint.
  const cleanup = () => frame.remove()
  view.addEventListener('afterprint', cleanup, { once: true })
  setTimeout(cleanup, 60_000)
  whenLogoReady(frameDocument).then(() => {
    view.focus()
    view.print()
  })
  return true
}
