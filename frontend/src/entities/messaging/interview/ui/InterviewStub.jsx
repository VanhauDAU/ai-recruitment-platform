import { ChevronDownIcon, ClockIcon, Link2Icon, MapPinIcon, PhoneIcon, UsersIcon, VideoIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { StatusDot } from '@/shared/ui/core'
import { interviewDateParts, interviewModeLabel, interviewStatusTag, interviewTimeRange } from '../lib/interview-labels'
import './interview.css'

const MODE_ICONS = { onsite: MapPinIcon, online: VideoIcon, phone: PhoneIcon }

/** Người phỏng vấn và người được mời chấm: thu gọn mặc định, mở ra thấy chức danh, email. */
function People({ interviewers = [], evaluators = [] }) {
  const people = [...interviewers, ...evaluators.map((person) => ({ ...person, evaluator: true }))]
  if (!people.length) return null
  const label = evaluators.length
    ? m.interview_people_with_evaluators({ count: people.length })
    : m.interview_people({ count: people.length })
  return (
    <details className="iv-team">
      <summary className="iv-stub__line iv-team__summary">
        <UsersIcon aria-hidden /> {label}
        <ChevronDownIcon aria-hidden className="iv-team__chevron" />
      </summary>
      <ul className="iv-team__list">
        {people.map((person) => (
          <li key={`${person.evaluator ? 'e' : 'i'}-${person.public_id}`} className="iv-team__item">
            <span className="iv-team__avatar" aria-hidden>{(person.name || '?').trim().charAt(0).toUpperCase()}</span>
            <span className="iv-team__text">
              <span className="iv-team__name">
                {person.name}
                {person.evaluator && <span className="iv-team__tag">{m.interview_access_evaluator()}</span>}
              </span>
              {(person.position || person.email) && (
                <span className="iv-team__meta">{[person.position, person.email].filter(Boolean).join(' · ')}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}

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
          <People interviewers={interview.interviewers} evaluators={interview.evaluators} />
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
