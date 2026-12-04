import { CalendarIcon, VideoIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { interviewModeLabel, interviewStatusTag, isLiveInterview } from '@/entities/messaging/interview'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { Avatar, Badge, LinkButton, StatusDot } from '@/shared/ui/core'
import { groupByDay } from '../model/calendar-range'

/** Một người: avatar nhỏ và tên (tên đầy đủ trong title khi bị cắt). */
function Person({ person }) {
  return (
    <span className="ic-person" title={person.name}>
      <Avatar name={person.name} size="xs" />
      <span>{person.name}</span>
    </span>
  )
}

/** Người tham gia phỏng vấn: một người thì hiện tên, nhiều người thì xếp avatar + tên đầu. */
function Participants({ people = [] }) {
  if (!people.length) return <span className="ic-row__cell ic-row__none">—</span>
  if (people.length === 1) return <span className="ic-row__cell"><Person person={people[0]} /></span>
  const names = people.map((person) => person.name).join(', ')
  return (
    <span className="ic-row__cell ic-people" title={names}>
      {people.slice(0, 3).map((person) => <Avatar key={person.public_id} name={person.name} size="xs" className="ic-people__avatar" />)}
      {people.length > 3 && <span className="ic-people__more" aria-hidden>+{people.length - 3}</span>}
      <span className="ic-people__names">{names}</span>
    </span>
  )
}

/** One interview row: time, who and what, where, organizer, interviewers, status; the row opens it. */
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
            {/* Người tổ chức đã rời công ty / bị khóa và buổi còn hiệu lực: owner cần bàn giao. */}
            {interview.organizer_unavailable && isLiveInterview(interview) && (
              <Badge tone="warning" className="ml-1.5 align-middle">{m.interview_needs_handover()}</Badge>
            )}
          </strong>
          <span>{[interview.job?.title, interview.round_name].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="ic-row__place">{place}</span>
        <span className="ic-row__cell">{interview.organizer ? <Person person={interview.organizer} /> : <span className="ic-row__none">—</span>}</span>
        <Participants people={interview.interviewers} />
        <StatusDot tone={status.tone} className="ic-row__status">{status.label}</StatusDot>
      </button>
      {/* Ô hành động luôn chiếm chỗ để cột của mọi dòng thẳng hàng, có nút "Tham gia" hay không. */}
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

/**
 * Interviews grouped by day (a sticky day header per group). `empty` is shown when the
 * range has nothing; `focusId` highlights (and scrolls to) one interview.
 */
export default function InterviewList({ interviews, focusId, todayKey, tomorrowKey, onOpen, empty }) {
  const groups = groupByDay(interviews)
  if (!groups.length) return empty
  return (
    <div className="ic-list">
      {/* Tiêu đề cột (màn rộng): cùng lưới với các dòng, chừa ô hành động bên phải. */}
      <div className="ic-cols" aria-hidden>
        <span className="ic-cols__grid">
          <span>{m.interview_col_time()}</span>
          <span>{m.interview_col_candidate()}</span>
          <span>{m.interview_col_place()}</span>
          <span>{m.interview_col_organizer()}</span>
          <span>{m.interview_col_participants()}</span>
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
