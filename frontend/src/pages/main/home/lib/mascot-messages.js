import { formatNumber } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'

export const LOGIN_PATH = '/dang-nhap'
const KEYWORD_MAX = 28

/** Tên gọi theo kiểu Việt: chữ cuối của họ tên ("Lê Văn Hậu" → "Hậu"). */
export function callName(fullName) {
  return (fullName || '').trim().split(/\s+/).at(-1) || ''
}

/** Mùa Giáng sinh: cả tháng 12 robot đội mũ Noel. */
export function isChristmasSeason(date = new Date()) {
  return date.getMonth() === 11
}

/** Câu chào theo giờ trong ngày; đêm Giáng sinh và ngày 25/12 chào riêng. */
export function greetingFor(date, fullName) {
  const name = callName(fullName) || m.candidate_home_mascot_guest_name()
  const day = date.getDate()
  if (isChristmasSeason(date) && (day === 24 || day === 25)) return m.candidate_home_mascot_greet_christmas({ name })
  const hour = date.getHours()
  if (hour >= 23 || hour < 5) return m.candidate_home_mascot_greet_late({ name })
  if (hour < 11) return m.candidate_home_mascot_greet_morning({ name })
  if (hour < 13) return m.candidate_home_mascot_greet_noon({ name })
  if (hour < 18) return m.candidate_home_mascot_greet_afternoon({ name })
  return m.candidate_home_mascot_greet_evening({ name })
}

/** Rút gọn từ khóa dài ở ranh giới từ để bong bóng không quá ba dòng. */
function shorten(text) {
  if (text.length <= KEYWORD_MAX) return text
  const cut = text.slice(0, KEYWORD_MAX - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`
}

/**
 * Lời mời bấm được, theo đúng tình trạng người dùng (ưu tiên từ trên xuống): có việc AI
 * gợi ý → mở trang việc phù hợp; chưa khai nhu cầu → trang thiết lập; có lần tìm trước →
 * tìm lại; khách → đăng nhập. `null` khi không có gì đáng nhắc.
 * Trả `{ text, href }` hoặc `{ text, search: { q, by } }`.
 */
export function pickNudge({ summary, lastSearch, isAuthenticated }) {
  if (summary?.status === 'ready' && summary.total > 0) {
    return { text: m.candidate_home_mascot_nudge_matches({ count: formatNumber(summary.total) }), href: summary.href }
  }
  if (summary?.status === 'preferences_required') {
    return { text: m.candidate_home_mascot_nudge_setup(), href: summary.href }
  }
  if (lastSearch?.q) {
    return {
      text: m.candidate_home_mascot_nudge_resume({ keyword: shorten(lastSearch.q) }),
      search: { q: lastSearch.q, by: lastSearch.by || 'title' },
    }
  }
  if (!isAuthenticated) return { text: m.candidate_home_mascot_nudge_login(), href: LOGIN_PATH }
  return null
}
