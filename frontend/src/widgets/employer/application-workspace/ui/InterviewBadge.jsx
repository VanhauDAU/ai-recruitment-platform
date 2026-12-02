import { CalendarIcon } from 'lucide-react'
import { interviewShortDate, interviewStatusTag } from '@/entities/messaging/interview'
import { m } from '@/shared/config/i18n'

const TONES = {
  success: 'border-success/30 bg-success-soft text-success',
  warning: 'border-warning/40 bg-warning-soft text-warning',
  danger: 'border-danger/30 bg-danger-soft text-danger',
  neutral: 'border-line bg-surface text-fg-muted',
}
const BASE = 'inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs tabular-nums hover:border-line-strong focus-visible:outline-2 focus-visible:outline-brand [&>svg]:size-3.5 [&>svg]:shrink-0'

/**
 * Next interview of a row or a Kanban card ("PV Th 5, 03/12 · 10:30"); an application in
 * "Phỏng vấn" without a time reads "Chưa có lịch". A click opens the interviews tab, or
 * the form when there is nothing to show yet.
 */
export default function InterviewBadge({ application, onOpen, onSchedule }) {
  const next = application.next_interview
  if (next) {
    const status = interviewStatusTag(next.display_status)
    return (
      <button type="button" className={`${BASE} ${TONES[status.tone] || TONES.neutral}`} title={status.label} onClick={() => onOpen?.()}>
        <CalendarIcon aria-hidden />
        <span className="truncate">{m.interview_badge({ time: interviewShortDate(next.starts_at) })}</span>
        <span className="sr-only">{status.label}</span>
      </button>
    )
  }
  if (application.status !== 'interviewed' || !onSchedule) return null
  return (
    <button type="button" className={`${BASE} border-dashed border-line-strong bg-surface text-fg-subtle`} onClick={() => onSchedule()}>
      <CalendarIcon aria-hidden />
      <span>{m.interview_badge_missing()}</span>
    </button>
  )
}
