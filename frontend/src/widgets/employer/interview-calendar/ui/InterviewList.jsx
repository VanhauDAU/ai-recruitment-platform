import { CalendarOutlined, VideoCameraOutlined } from '@ant-design/icons'
import { Skeleton } from 'antd'
import { useEffect, useRef } from 'react'
import { interviewModeLabel, interviewStatusTag, isLiveInterview } from '@/entities/messaging/interview'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { StatusText } from '@/shared/ui/connect-kit'
import { groupByDay } from '../model/calendar-range'

const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(-2).map((part) => part[0]).join('').toUpperCase()

function People({ interview }) {
  const people = [interview.organizer, ...(interview.interviewers || [])].filter(Boolean)
  if (!people.length) return null
  return (
    <span className="ic-people" title={people.map((person) => person.name).join(', ')}>
      {people.slice(0, 3).map((person) => <span key={person.public_id} className="ic-people__avatar" aria-hidden>{initials(person.name)}</span>)}
      {people.length > 3 && <span className="ic-people__more" aria-hidden>+{people.length - 3}</span>}
      <span className="sr-only">{people.map((person) => person.name).join(', ')}</span>
    </span>
  )
}

/** One interview row: time, who and what, where, people, status; the row opens it. */
export function InterviewRow({ interview, focused, onOpen }) {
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
    <li ref={ref} className={`ic-row${focused ? ' is-focused' : ''}${muted ? ' is-muted' : ''}`}>
      <button type="button" className="ic-row__main" onClick={() => onOpen(interview)}>
        <span className="ic-row__time">
          <strong>{formatClockTime(start)}</strong>
          <span>{m.interview_duration({ minutes: interview.duration_minutes })}</span>
        </span>
        <span className="ic-row__who">
          <strong>{interview.candidate?.name}</strong>
          <span>{[interview.job?.title, interview.round_name].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="ic-row__place">{place}</span>
        <People interview={interview} />
        <StatusText tone={status.tone} className="ic-row__status">{status.label}</StatusText>
      </button>
      {joinable && (
        <a className="ic-row__join" href={interview.meeting_url} target="_blank" rel="noopener nofollow" aria-label={m.interview_join_with({ name: interview.candidate?.name || '' })}>
          <VideoCameraOutlined aria-hidden /> <span>{m.interview_join()}</span>
        </a>
      )}
    </li>
  )
}

function dayTitle(group, todayKey, tomorrowKey) {
  const text = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }).format(group.date)
  if (group.key === todayKey) return { text, tag: m.interview_today() }
  if (group.key === tomorrowKey) return { text, tag: m.interview_tomorrow() }
  return { text, tag: '' }
}

/**
 * Interviews grouped by day (a sticky day header per group). `empty` is shown when the
 * range has nothing; `focusId` highlights (and scrolls to) one interview.
 */
export default function InterviewList({ interviews, loading, focusId, todayKey, tomorrowKey, onOpen, empty }) {
  if (loading) {
    return (
      <div className="ic-list" aria-busy>
        {[1, 2, 3].map((item) => <Skeleton key={item} active title={{ width: '30%' }} paragraph={{ rows: 1, width: '80%' }} className="ic-skeleton" />)}
      </div>
    )
  }
  const groups = groupByDay(interviews)
  if (!groups.length) return empty
  return (
    <div className="ic-list">
      {groups.map((group) => {
        const title = dayTitle(group, todayKey, tomorrowKey)
        return (
          <section key={group.key} className="ic-day" aria-labelledby={`ic-day-${group.key}`}>
            <h3 id={`ic-day-${group.key}`} className={`ic-day__head${group.key === todayKey ? ' is-today' : ''}`}>
              <CalendarOutlined aria-hidden />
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
