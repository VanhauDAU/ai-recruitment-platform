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

// Một bộ nhãn cho mọi màn (`display_status` do server tính từ trạng thái + giờ hẹn).
// Tone theo StatusDot/Badge: neutral chờ/đã qua, success đã chốt, warning cần NTD xử lý, danger dừng.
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

/** `{ label, tone }` of a `display_status`; an unknown code reads as itself. */
export function interviewStatusTag(displayStatus) {
  const [label, tone] = DISPLAY[displayStatus] || [() => displayStatus || '', 'neutral']
  return { label: label(), tone }
}

/** Still holds a slot: waiting for the candidate, confirmed, or asked to move. */
export function isLiveInterview(interview) {
  return ['awaiting', 'confirmed', 'ongoing', 'reschedule_requested'].includes(interview?.display_status)
}

/** Round whose scorecards are open or already in: running (scored during the interview), done, or scored. */
export function hasRoundReviews(interview) {
  return ['ongoing', 'done'].includes(interview?.display_status) || interview?.reviews?.count > 0
}

/** The round's own name, else "Vòng N" by its order among the application's rounds. */
export function interviewRoundLabel(interview, number) {
  return interview?.round_name || (number ? m.interview_round({ number }) : m.interview_title())
}

/** Weekday / day / month for the calendar stub ("Th 5", 27, "Th11"). */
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

/** "09:00 – 09:45" from the start time and the duration in minutes. */
export function interviewTimeRange(value, minutes = 0) {
  const start = new Date(value)
  if (Number.isNaN(start.getTime())) return ''
  const end = new Date(start.getTime() + (Number(minutes) || 0) * 60_000)
  return `${formatClockTime(start)} – ${formatClockTime(end)}`
}

/** "Th 5, 03/12 · 10:30" — the short form used on badges and list rows. */
export function interviewShortDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const day = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'short', day: '2-digit', month: '2-digit' }).format(date)
  return `${day} · ${formatClockTime(date)}`
}
