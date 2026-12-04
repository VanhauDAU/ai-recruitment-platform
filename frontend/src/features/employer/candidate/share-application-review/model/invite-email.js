const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/
const NAMED = /^\s*"?([^"<]*?)"?\s*<\s*([^\s<>]+)\s*>\s*$/

/** Tên miền hộp thư phổ biến; gõ đúng một tên miền này thì không gợi ý (`ymail.com` không thành gmail). */
const COMMON_DOMAINS = [
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.com.vn', 'ymail.com', 'outlook.com', 'outlook.com.vn',
  'hotmail.com', 'live.com', 'msn.com', 'icloud.com', 'me.com', 'mail.com', 'proton.me', 'protonmail.com',
  'fpt.com', 'fpt.edu.vn', 'vnpt.vn', 'viettel.com.vn',
]

export function isEmail(value) {
  return EMAIL.test(String(value ?? '').trim())
}

/** `"Lê Ngọc Anh" <anh@x.com>` hoặc `anh@x.com` (dán từ hộp thư) → `{ name, email }`; không khớp → `null`. */
export function parseNamedEmail(text) {
  const value = String(text ?? '').trim()
  const named = value.match(NAMED)
  if (named && isEmail(named[2])) return { name: named[1].trim(), email: named[2] }
  return isEmail(value) ? { name: '', email: value } : null
}

/** Khoảng cách sửa (có hoán vị hai ký tự liền nhau: `gmial` → `gmail` là 1). */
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

/**
 * Email có tên miền gần giống một tên miền quen (`gmial.com`, `gmail.con`, tên miền công ty
 * qua `domains`) → email đã sửa; không thì `''`.
 */
export function suggestEmailDomain(value, domains = []) {
  const email = String(value ?? '').trim()
  const at = email.lastIndexOf('@')
  if (at < 1) return ''
  const domain = email.slice(at + 1).toLowerCase()
  const known = [...new Set([...domains.map((item) => item.toLowerCase()), ...COMMON_DOMAINS])]
  if (!domain || known.includes(domain)) return ''
  let best = ''
  let bestDistance = Infinity
  // Nhãn đầu ngắn (`fpt`, `msn`) dễ trùng tên miền thật khác (`ftu.edu.vn`): không gợi ý về chúng.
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
