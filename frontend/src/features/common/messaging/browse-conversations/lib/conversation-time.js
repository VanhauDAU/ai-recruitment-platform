import { formatClockTime, localDayKey } from '@/shared/lib/date-time'

const pad = (number) => String(number).padStart(2, '0')

export function formatConversationTime(value, now = new Date()) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  if (localDayKey(date) === localDayKey(now)) return formatClockTime(date)
  const dayMonth = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`
  return date.getFullYear() === now.getFullYear() ? dayMonth : `${dayMonth}/${date.getFullYear()}`
}
