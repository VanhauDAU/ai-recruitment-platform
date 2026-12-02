// Nhận ra đường dẫn trong chữ của hồ sơ trích xuất và gắn link. Cùng quy tắc với
// backend `apps/matching/domain/links.py`: có giao thức hoặc "www.", hoặc tên miền của một
// trang hồ sơ kèm đường dẫn ("github.com/an"). Chỉ http/https mới thành link.

const PROFILE_SITES = {
  'linkedin.com': 'linkedin',
  'github.com': 'github',
  'github.io': 'github',
  'gitlab.com': 'gitlab',
  'behance.net': 'behance',
  'dribbble.com': 'dribbble',
  'facebook.com': 'facebook',
  'fb.com': 'facebook',
  'instagram.com': 'instagram',
  'tiktok.com': 'tiktok',
  'youtube.com': 'youtube',
  'youtu.be': 'youtube',
  'x.com': 'x',
  'twitter.com': 'x',
}
const SITES = Object.keys(PROFILE_SITES).map((domain) => domain.replaceAll('.', '\\.')).join('|')
const URL_PATTERN = new RegExp(String.raw`(?:https?:\/\/|www\.)[^\s<>"'\`]+|(?:[a-z0-9-]+\.)*(?:${SITES})\/[^\s<>"'\`]*`, 'gi')
// Không bắt đầu ngay sau chữ, "@" hay "." (giữa email, giữa tên miền khác).
const GLUED_BEFORE = /[\p{L}\p{N}_@./]/u
const TRAILING = /[.,;:!?)\]}>…]+$/

export function linkKind(href) {
  const host = new URL(href).hostname.toLowerCase().replace(/^(www|m)\./, '')
  const domain = Object.keys(PROFILE_SITES).find((site) => host === site || host.endsWith(`.${site}`))
  return domain ? PROFILE_SITES[domain] : 'website'
}

/** Địa chỉ http/https đầy đủ, hoặc null nếu không phải một địa chỉ web hợp lệ. */
export function safeHref(raw) {
  const value = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') ? url.href : null
  } catch {
    return null
  }
}

function splitTail(raw) {
  let url = raw.replace(TRAILING, '')
  // Giữ ")" khi đường dẫn có "(" tương ứng.
  while ((url.match(/\(/g) || []).length > (url.match(/\)/g) || []).length && raw[url.length] === ')') url += ')'
  return [url, raw.slice(url.length)]
}

/** Chữ → [{ type: 'text', value } | { type: 'link', value, href, kind }]. */
export function linkifyText(text) {
  const tokens = []
  let cursor = 0
  for (const match of String(text).matchAll(URL_PATTERN)) {
    if (match.index > 0 && GLUED_BEFORE.test(text[match.index - 1])) continue
    const [raw] = splitTail(match[0])
    const href = safeHref(raw)
    if (!href) continue
    if (match.index > cursor) tokens.push({ type: 'text', value: text.slice(cursor, match.index) })
    tokens.push({ type: 'link', value: raw, href, kind: linkKind(href) })
    cursor = match.index + raw.length
  }
  if (cursor < text.length) tokens.push({ type: 'text', value: text.slice(cursor) })
  return tokens
}

function monthIndex(value) {
  const match = /^(\d{4})-(\d{2})$/.exec(value || '')
  return match ? Number(match[1]) * 12 + Number(match[2]) - 1 : null
}

/**
 * Số tháng của một mục ('YYYY-MM', `end` null là đến nay), tính cả tháng đầu và tháng cuối.
 * Mốc chỉ ghi năm thì không tính (null), để không hiện một thời lượng CV không ghi.
 */
export function itemMonths(start, end, today = new Date()) {
  const first = monthIndex(start)
  const last = end == null ? today.getFullYear() * 12 + today.getMonth() : monthIndex(end)
  if (first == null || last == null || last < first) return null
  return last - first + 1
}
