import { getIntlLocale, getLocale, m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'

export const INTERVIEW_MODES = [
  ['onsite', m.interview_mode_onsite],
  ['online', m.interview_mode_online],
  ['phone', m.interview_mode_phone],
]
const MODE_LABELS = Object.fromEntries(INTERVIEW_MODES)

export function interviewModeLabel(mode) {
  return MODE_LABELS[mode]?.() || mode || ''
}

const DISPLAY = {
  awaiting: [m.interview_status_awaiting, 'neutral'],
  confirmed: [m.interview_status_confirmed, 'success'],
  ongoing: [m.interview_status_ongoing, 'success'],
  done: [m.interview_status_done, 'neutral'],
  reschedule_requested: [m.interview_status_reschedule_requested, 'warning'],
  declined: [m.interview_status_declined, 'danger'],
  cancelled: [m.interview_status_cancelled, 'danger'],
  superseded: [m.interview_status_superseded, 'neutral'],
  expired: [m.interview_status_expired, 'neutral'],
}

export function interviewStatusTag(displayStatus) {
  const [label, tone] = DISPLAY[displayStatus] || [() => displayStatus || '', 'neutral']
  return { label: label(), tone }
}

export function isLiveInterview(interview) {
  return ['awaiting', 'confirmed', 'ongoing', 'reschedule_requested'].includes(interview?.display_status)
}

export function hasRoundReviews(interview) {
  return ['ongoing', 'done'].includes(interview?.display_status) || interview?.reviews?.count > 0
}

export function interviewRoundLabel(interview, number) {
  return interview?.round_name || (number ? m.interview_round({ number }) : m.interview_title())
}

export function interviewDateParts(value, locale = getLocale()) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return { weekday: '', day: '', month: '' }
  return {
    weekday: new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'short' }).format(date),
    day: date.getDate(),
    month: locale === 'vi'
      ? `Th${date.getMonth() + 1}`
      : new Intl.DateTimeFormat(getIntlLocale(), { month: 'short' }).format(date),
  }
}

export function interviewTimeRange(value, minutes = 0) {
  const start = new Date(value)
  if (Number.isNaN(start.getTime())) return ''
  const end = new Date(start.getTime() + (Number(minutes) || 0) * 60_000)
  return `${formatClockTime(start)} – ${formatClockTime(end)}`
}

export function interviewShortDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const day = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'short', day: '2-digit', month: '2-digit' }).format(date)
  return `${day} · ${formatClockTime(date)}`
}

const UPCOMING = ['awaiting', 'confirmed', 'reschedule_requested']

/** "Còn 2 ngày" / "Còn 3 giờ" / "Đang diễn ra" cho buổi còn hiệu lực; rỗng khi đã qua hoặc đã hủy. */
export function interviewCountdown(interview, now = new Date()) {
  if (interview?.display_status === 'ongoing') return m.interview_happening_now()
  if (!UPCOMING.includes(interview?.display_status)) return ''
  const minutes = Math.ceil((new Date(interview.starts_at).getTime() - now.getTime()) / 60_000)
  if (!(minutes > 0)) return ''
  if (minutes < 60) return m.interview_starts_in_minutes({ count: minutes })
  if (minutes < 24 * 60) return m.interview_starts_in_hours({ count: Math.round(minutes / 60) })
  return m.interview_starts_in_days({ count: Math.round(minutes / (24 * 60)) })
}
