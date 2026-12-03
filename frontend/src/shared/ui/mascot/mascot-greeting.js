import { m } from '@/shared/config/i18n'

// Một câu chào cho cả phiên: robot nào gặp người dùng trước (hero trang chủ hay robot góc
// màn hình) thì chào, robot còn lại im để không chào hai lần.
const GREETED_KEY = 'procv_home_mascot_greeted'

export function hasGreetedThisSession() {
  try {
    return window.sessionStorage.getItem(GREETED_KEY) === '1'
  } catch {
    return false
  }
}

export function markGreetedThisSession() {
  try {
    window.sessionStorage.setItem(GREETED_KEY, '1')
  } catch {
    // Trình duyệt chặn storage: chào lại mỗi lần vào trang cũng không sao.
  }
}

/** Tên gọi theo kiểu Việt: chữ cuối của họ tên ("Lê Văn Hậu" → "Hậu"). */
export function callName(fullName) {
  return (fullName || '').trim().split(/\s+/).at(-1) || ''
}

/** Câu chào theo giờ trong ngày; đêm Giáng sinh và ngày 25/12 chào riêng. */
export function greetingFor(date, fullName) {
  const name = callName(fullName) || m.mascot_guest_name()
  const day = date.getDate()
  if (date.getMonth() === 11 && (day === 24 || day === 25)) return m.mascot_greet_christmas({ name })
  const hour = date.getHours()
  if (hour >= 23 || hour < 5) return m.mascot_greet_late({ name })
  if (hour < 11) return m.mascot_greet_morning({ name })
  if (hour < 13) return m.mascot_greet_noon({ name })
  if (hour < 18) return m.mascot_greet_afternoon({ name })
  return m.mascot_greet_evening({ name })
}
