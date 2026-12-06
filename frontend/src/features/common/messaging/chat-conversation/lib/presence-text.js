import { m } from '@/shared/config/i18n'
import { formatTimeAgo } from '@/shared/lib/date-time'

const MAX_RECENT_ACTIVE_MS = 7 * 24 * 60 * 60 * 1000

export function counterpartPresenceText(counterpart, now = Date.now()) {
  if (!counterpart) return ''
  if (counterpart.online) return m.connect_presence_online()
  if (!counterpart.last_active_at) return ''
  const timestamp = Date.parse(counterpart.last_active_at)
  if (Number.isNaN(timestamp)) return ''
  const elapsed = now - timestamp
  if (elapsed < 0 || elapsed > MAX_RECENT_ACTIVE_MS) return ''
  if (elapsed < 60_000) return m.connect_presence_just_now()
  return m.connect_presence_active_ago({ time: formatTimeAgo(timestamp, now, { inSentence: true }) })
}
