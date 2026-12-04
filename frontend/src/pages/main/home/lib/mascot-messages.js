import { formatNumber } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'

export const LOGIN_PATH = '/dang-nhap'
const KEYWORD_MAX = 28

function shorten(text) {
  if (text.length <= KEYWORD_MAX) return text
  const cut = text.slice(0, KEYWORD_MAX - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`
}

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
