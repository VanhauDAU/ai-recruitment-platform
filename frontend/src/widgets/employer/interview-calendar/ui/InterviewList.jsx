import { CalendarIcon, VideoIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { interviewModeLabel, interviewStatusTag, isLiveInterview } from '@/entities/messaging/interview'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { Avatar, Badge, LinkButton, StatusDot } from '@/shared/ui/core'
import { groupByDay } from '../model/calendar-range'

function Person({ person }) {
  return (
    <span className="ic-person" title={person.name}>
      <Avatar name={person.name} size="xs" />
      <span>{person.name}</span>
    </span>
  )
}

function Reviewers({ reviewers = [] }) {
  if (!reviewers.length) return <span className="ic-row__cell ic-row__none">—</span>
  const names = reviewers.map((person) => person.name).join(', ')
  const done = reviewers.filter((person) => person.reviewed).length
  return (
    <span className="ic-row__cell ic-people" title={names}>
      {reviewers.slice(0, 3).map((person, index) => <Avatar key={index} name={person.name} size="xs" className="ic-people__avatar" />)}
      {reviewers.length > 3 && <span className="ic-people__more" aria-hidden>+{reviewers.length - 3}</span>}
      <span className="ic-people__names">{names}</span>
      {done > 0 && <span className="ic-people__more">{m.interview_reviewers_done({ done, total: reviewers.length })}</span>}
    </span>
  )
}

function InterviewRow({ interview, focused, onOpen }) {
  const ref = useRef(null)
  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [focused])
  const start = new Date(interview.starts_at)
  const status = interviewStatusTag(interview.display_status)
  const place = interview.mode === 'online' ? m.interview_mode_online() : interview.location || interviewModeLabel(interview.mode)
  const joinable = isLiveInterview(interview) && interview.mode === 'online' && interview.meeting_url
  const muted = ['cancelled', 'declined', 'superseded', 'expired'].includes(interview.display_status)
  return (
    <li ref={ref} className="ic-row" aria-current={focused || undefined} data-muted={muted || undefined}>
      <button type="button" className="ic-row__main" onClick={() => onOpen(interview)}>
        <span className="ic-row__time">
          <strong>{formatClockTime(start)}</strong>
          <span>{m.interview_duration({ minutes: interview.duration_minutes })}</span>
        </span>
        <span className="ic-row__who">
          <strong>
            {interview.candidate?.name}
            {interview.organizer_unavailable && isLiveInterview(interview) && (
              <Badge tone="warning" className="ml-1.5 align-middle">{m.interview_needs_handover()}</Badge>
            )}
          </strong>
          <span>{[interview.job?.title, interview.round_name].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="ic-row__place">{place}</span>
        <span className="ic-row__cell">{interview.organizer ? <Person person={interview.organizer} /> : <span className="ic-row__none">—</span>}</span>
        <Reviewers reviewers={interview.reviewers} />
        <StatusDot tone={status.tone} className="ic-row__status">{status.label}</StatusDot>
      </button>
      <span className="ic-row__action">
        {joinable && (
          <LinkButton
            href={interview.meeting_url}
            size="sm"
            icon={<VideoIcon aria-hidden />}
            aria-label={m.interview_join_with({ name: interview.candidate?.name || '' })}
          >
            {m.interview_join()}
          </LinkButton>
        )}
      </span>
    </li>
  )
}

function dayTitle(group, todayKey, tomorrowKey) {
  const text = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }).format(group.date)
  if (group.key === todayKey) return { text, tag: m.interview_today() }
  if (group.key === tomorrowKey) return { text, tag: m.interview_tomorrow() }
  return { text, tag: '' }
}

export default function InterviewList({ interviews, focusId, todayKey, tomorrowKey, onOpen, empty }) {
  const groups = groupByDay(interviews)
  if (!groups.length) return empty
  return (
    <div className="ic-list">
      <div className="ic-cols" aria-hidden>
        <span className="ic-cols__grid">
          <span>{m.interview_col_time()}</span>
          <span>{m.interview_col_candidate()}</span>
          <span>{m.interview_col_place()}</span>
          <span>{m.interview_col_organizer()}</span>
          <span>{m.interview_col_reviewers()}</span>
          <span>{m.interview_col_status()}</span>
        </span>
        <span className="ic-row__action" />
      </div>
      {groups.map((group) => {
        const title = dayTitle(group, todayKey, tomorrowKey)
        return (
          <section key={group.key} className="ic-day" aria-labelledby={`ic-day-${group.key}`}>
            <h3 id={`ic-day-${group.key}`} className="ic-day__head" data-today={group.key === todayKey || undefined}>
              <CalendarIcon aria-hidden />
              <span className="ic-day__date">{title.text}</span>
              {title.tag && <span className="ic-day__tag">{title.tag}</span>}
              <span className="ic-day__count">{m.interview_count({ count: group.items.length })}</span>
            </h3>
            <ol className="ic-rows">
              {group.items.map((interview) => (
                <InterviewRow key={interview.public_id} interview={interview} focused={interview.public_id === focusId} onOpen={onOpen} />
              ))}
            </ol>
          </section>
        )
      })}
    </div>
  )
}
