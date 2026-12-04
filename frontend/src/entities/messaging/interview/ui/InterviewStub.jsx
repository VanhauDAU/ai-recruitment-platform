import { ClockIcon, Link2Icon, MapPinIcon, PhoneIcon, UsersIcon, VideoIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { StatusDot } from '@/shared/ui/core'
import { interviewDateParts, interviewModeLabel, interviewStatusTag, interviewTimeRange } from '../lib/interview-labels'
import './interview.css'

const MODE_ICONS = { onsite: MapPinIcon, online: VideoIcon, phone: PhoneIcon }

/**
 * One interview as a calendar stub. `title` is the round label, `children` extra lines
 * (candidate, job…), `actions` the row under the stub (a `.iv-stub__actions` element that
 * renders nothing when there is nothing to do). `compact`
 * keeps the chat-card width; `current` highlights the live round of an application;
 * `viewer` is 'candidate' on the candidate's side (their own note reads "Bạn nhắn").
 */
export default function InterviewStub({
  interview,
  title,
  children,
  actions,
  compact = false,
  current = false,
  showNotes = true,
  viewer = 'recruiter',
  className = '',
  ...rest
}) {
  const date = interviewDateParts(interview.starts_at)
  const status = interviewStatusTag(interview.display_status)
  const ModeIcon = MODE_ICONS[interview.mode] || MapPinIcon
  const muted = ['cancelled', 'superseded', 'declined'].includes(interview.display_status)
  const classes = [
    'iv-stub',
    compact && 'iv-stub--compact',
    current && 'iv-stub--current',
    muted && 'iv-stub--muted',
    className,
  ].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      <div className="iv-stub__zones">
        <div className="iv-stub__date" aria-hidden>
          <span className="iv-stub__weekday">{date.weekday}</span>
          <span className="iv-stub__day">{date.day}</span>
          <span className="iv-stub__month">{date.month}</span>
        </div>
        <div className="iv-stub__info">
          <div className="iv-stub__head">
            <span className="iv-stub__time">{interviewTimeRange(interview.starts_at, interview.duration_minutes)}</span>
            {title && <span className="iv-stub__round">{title}</span>}
          </div>
          <span className="iv-stub__line"><ModeIcon aria-hidden /> {interviewModeLabel(interview.mode)}</span>
          {interview.location && <span className="iv-stub__line"><MapPinIcon aria-hidden /> {interview.location}</span>}
          {interview.meeting_url && (
            <span className="iv-stub__line">
              <Link2Icon aria-hidden />
              <a href={interview.meeting_url} target="_blank" rel="noopener nofollow">{interview.meeting_url}</a>
            </span>
          )}
          {interview.interviewers?.length > 0 && (
            <span className="iv-stub__line">
              <UsersIcon aria-hidden /> {interview.interviewers.map((person) => person.name).join(', ')}
            </span>
          )}
          {interview.ended_early && (
            <span className="iv-stub__line"><ClockIcon aria-hidden /> {m.interview_ended_early({ time: formatClockTime(interview.ends_at) })}</span>
          )}
          {children}
          {showNotes && interview.note && <p className="iv-stub__note">{interview.note}</p>}
          {showNotes && interview.candidate_note && (
            <p className="iv-stub__note">
              <strong>{viewer === 'candidate' ? m.interview_my_note() : m.interview_candidate_note()}</strong> “{interview.candidate_note}”
            </p>
          )}
          <StatusDot tone={status.tone}>{status.label}</StatusDot>
        </div>
      </div>
      {actions}
    </div>
  )
}
