import { CheckIcon, ChevronDownIcon, ClockIcon, Link2Icon, MapPinIcon, PhoneIcon, UserRoundIcon, UsersIcon, VideoIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { StatusDot } from '@/shared/ui/core'
import { interviewCountdown, interviewDateParts, interviewModeLabel, interviewStatusTag, interviewTimeRange } from '../lib/interview-labels'
import './interview.css'

const MODE_ICONS = { onsite: MapPinIcon, online: VideoIcon, phone: PhoneIcon }

function Reviewer({ person }) {
  return (
    <li className="iv-team__item">
      <span className="iv-team__avatar" aria-hidden>{(person.name || '?').trim().charAt(0).toUpperCase()}</span>
      <span className="iv-team__text">
        <span className="iv-team__name">{person.name}</span>
        {person.email && <span className="iv-team__meta">{person.email}</span>}
      </span>
      {person.reviewed && <CheckIcon aria-label={m.interview_reviewer_scored()} className="iv-team__done" />}
    </li>
  )
}

function Organizer({ interview }) {
  const person = interview.organizer
  if (!person) return null
  return (
    <span className="iv-stub__line">
      <UserRoundIcon aria-hidden />
      <span>
        {m.interview_organizer({ name: [person.name, person.position].filter(Boolean).join(' · ') })}
        {interview.organizer_unavailable && <span className="iv-stub__warn"> {m.interview_organizer_left()}</span>}
      </span>
    </span>
  )
}

/** Người chấm qua link email của vòng (ADR-0045); email chỉ người phụ trách thấy. */
function Reviewers({ reviewers }) {
  if (!reviewers?.length) return null
  return (
    <details className="iv-team">
      <summary className="iv-stub__line iv-team__summary">
        <UsersIcon aria-hidden /> {m.interview_reviewers_count({ count: reviewers.length })}
        <ChevronDownIcon aria-hidden className="iv-team__chevron" />
      </summary>
      <ul className="iv-team__list">
        {reviewers.map((person, index) => <Reviewer key={person.email || index} person={person} />)}
      </ul>
    </details>
  )
}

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
  const countdown = interviewCountdown(interview)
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
            <span className="iv-stub__time">
              {interviewTimeRange(interview.starts_at, interview.duration_minutes)}
              <span className="iv-stub__duration"> · {m.interview_duration({ minutes: interview.duration_minutes })}</span>
            </span>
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
          {viewer !== 'candidate' && <Organizer interview={interview} />}
          {viewer !== 'candidate' && <Reviewers reviewers={interview.reviewers} />}
          {interview.ended_early && (
            <span className="iv-stub__line"><ClockIcon aria-hidden /> {m.interview_ended_early({ time: formatClockTime(interview.ends_at) })}</span>
          )}
          {children}
          {showNotes && interview.internal_note && (
            <p className="iv-stub__note"><strong>{m.interview_internal_note()}</strong> {interview.internal_note}</p>
          )}
          {showNotes && interview.note && (
            <p className="iv-stub__note">
              {viewer !== 'candidate' && <strong>{m.interview_note_to_candidate()}</strong>} {interview.note}
            </p>
          )}
          {showNotes && interview.candidate_note && (
            <p className="iv-stub__note">
              <strong>{viewer === 'candidate' ? m.interview_my_note() : m.interview_candidate_note()}</strong> “{interview.candidate_note}”
            </p>
          )}
          <span className="iv-stub__status">
            <StatusDot tone={status.tone}>{status.label}</StatusDot>
            {countdown && <span className="iv-stub__countdown">{countdown}</span>}
          </span>
        </div>
      </div>
      {actions}
    </div>
  )
}
