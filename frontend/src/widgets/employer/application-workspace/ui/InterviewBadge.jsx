import { CalendarOutlined } from '@ant-design/icons'
import { interviewShortDate, interviewStatusTag } from '@/entities/messaging/interview'
import { m } from '@/shared/config/i18n'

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
      <button
        type="button"
        className={`aw-iv-badge aw-iv-badge--${status.tone}`}
        title={status.label}
        onClick={(event) => {
          event.stopPropagation()
          onOpen?.()
        }}
      >
        <CalendarOutlined aria-hidden />
        <span>{m.interview_badge({ time: interviewShortDate(next.starts_at) })}</span>
        <span className="sr-only">{status.label}</span>
      </button>
    )
  }
  if (application.status !== 'interviewed' || !onSchedule) return null
  return (
    <button
      type="button"
      className="aw-iv-badge aw-iv-badge--missing"
      onClick={(event) => {
        event.stopPropagation()
        onSchedule()
      }}
    >
      <CalendarOutlined aria-hidden />
      <span>{m.interview_badge_missing()}</span>
    </button>
  )
}
