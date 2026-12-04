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
const GLUED_BEFORE = /[\p{L}\p{N}_@./]/u
const TRAILING = /[.,;:!?)\]}>…]+$/

function linkKind(href) {
  const host = new URL(href).hostname.toLowerCase().replace(/^(www|m)\./, '')
  const domain = Object.keys(PROFILE_SITES).find((site) => host === site || host.endsWith(`.${site}`))
  return domain ? PROFILE_SITES[domain] : 'website'
}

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
  while ((url.match(/\(/g) || []).length > (url.match(/\)/g) || []).length && raw[url.length] === ')') url += ')'
  return [url, raw.slice(url.length)]
}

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

export function itemMonths(start, end, today = new Date()) {
  const first = monthIndex(start)
  const last = end == null ? today.getFullYear() * 12 + today.getMonth() : monthIndex(end)
  if (first == null || last == null || last < first) return null
  return last - first + 1
}
