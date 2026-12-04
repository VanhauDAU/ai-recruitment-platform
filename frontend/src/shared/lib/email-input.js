const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/
const NAMED = /^\s*"?([^"<]*?)"?\s*<\s*([^\s<>]+)\s*>\s*$/

const LOCAL = /^[-!#$%&'*+/=?^_`{}|~0-9a-z]+(\.[-!#$%&'*+/=?^_`{}|~0-9a-z]+)*$/
const DOMAIN_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const TLD = /^[a-z]{2,24}$/

// Giữ khớp với common/email/address.py: đuôi gõ nhầm của nhóm đầu bị chặn hẳn.
const COMMON_DOMAINS = [
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.com.vn', 'outlook.com', 'outlook.com.vn',
  'hotmail.com', 'icloud.com', 'live.com', 'proton.me', 'protonmail.com',
]
const OTHER_REAL_DOMAINS = [
  'mail.com', 'ymail.com', 'me.com', 'mac.com', 'msn.com', 'aol.com', 'gmx.com', 'zoho.com', 'yandex.com',
  'qq.com', '163.com', 'hotmail.com.vn', 'live.com.vn', 'fpt.com', 'fpt.edu.vn', 'vnpt.vn', 'viettel.com.vn',
]

export function isEmail(value) {
  return EMAIL.test(String(value ?? '').trim())
}

function commonTypo(domain) {
  if (COMMON_DOMAINS.includes(domain) || OTHER_REAL_DOMAINS.includes(domain)) return ''
  const best = COMMON_DOMAINS.reduce((found, item) => (editDistance(domain, item) < editDistance(domain, found) ? item : found))
  return editDistance(domain, best) <= (best.length > 8 ? 2 : 1) ? best : ''
}

/** Lỗi của email gõ tay trước khi gửi thư: ``'invalid'``, email đã sửa đuôi khi gõ nhầm đuôi
 * phổ biến (vd ``lan@gmail.com`` cho ``lan@gmial.com``), hoặc ``''`` khi dùng được. */
export function emailProblem(value) {
  const email = String(value ?? '').trim().toLowerCase()
  const at = email.lastIndexOf('@')
  const local = email.slice(0, at)
  const labels = email.slice(at + 1).split('.')
  if (
    at < 1 || email.length > 254 || local.length > 64 || !LOCAL.test(local)
    || labels.length < 2 || !TLD.test(labels.at(-1)) || !labels.every((label) => DOMAIN_LABEL.test(label))
  ) return 'invalid'
  const typo = commonTypo(labels.join('.'))
  return typo ? `${local}@${typo}` : ''
}

export function parseNamedEmail(text) {
  const value = String(text ?? '').trim()
  const named = value.match(NAMED)
  if (named && isEmail(named[2])) return { name: named[1].trim(), email: named[2] }
  return isEmail(value) ? { name: '', email: value } : null
}

function editDistance(a, b) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j += 1) rows[0][j] = j
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1)
    }
  }
  return rows[a.length][b.length]
}

export function suggestEmailDomain(value, domains = []) {
  const email = String(value ?? '').trim()
  const at = email.lastIndexOf('@')
  if (at < 1) return ''
  const domain = email.slice(at + 1).toLowerCase()
  const known = [...new Set([...domains.map((item) => item.toLowerCase()), ...COMMON_DOMAINS, ...OTHER_REAL_DOMAINS])]
  if (!domain || known.includes(domain)) return ''
  let best = ''
  let bestDistance = Infinity
  for (const candidate of known.filter((item) => item.split('.')[0].length >= 5)) {
    const distance = editDistance(domain, candidate)
    if (distance < bestDistance && distance <= (candidate.length > 8 ? 2 : 1)) {
      best = candidate
      bestDistance = distance
    }
  }
  return best ? `${email.slice(0, at)}@${best}` : ''
}

export function emailDomain(email) {
  const value = String(email ?? '')
  return value.includes('@') ? value.slice(value.lastIndexOf('@') + 1).toLowerCase() : ''
}
