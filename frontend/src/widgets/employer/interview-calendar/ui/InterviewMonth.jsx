import { PlusIcon } from 'lucide-react'
import { useMemo } from 'react'
import { interviewStatusTag } from '@/entities/messaging/interview'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { Button } from '@/shared/ui/core'
import { addDays, groupByDay, startOfWeek } from '../model/calendar-range'
import InterviewList from './InterviewList'

const VISIBLE_CHIPS = 3

function weekdayNames() {
  const monday = startOfWeek(new Date())
  const format = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'short' })
  return Array.from({ length: 7 }, (_, index) => format.format(addDays(monday, index)))
}

const dayTitle = (key) => new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long', day: '2-digit', month: '2-digit' })
  .format(new Date(`${key}T00:00:00`))

/**
 * Month grid (Monday first). Each day shows up to three interviews (time + candidate,
 * colored by status); "+n" lists the whole day. Picking a day shows its agenda under the
 * grid — on phones the cells only carry a count, the agenda does the rest. From today on,
 * `onScheduleDay(key)` adds "Đặt lịch ngày này" to the agenda and a "+" on hover (desktop).
 */
export default function InterviewMonth({ calendar, onOpen, onScheduleDay }) {
  const { monthDays, interviews, selectedDay, todayKey, tomorrowKey } = calendar
  const byDay = useMemo(() => new Map(groupByDay(interviews).map((group) => [group.key, group.items])), [interviews])
  const names = useMemo(() => weekdayNames(), [])
  const inMonth = monthDays.some((day) => day.key === todayKey && !day.outside)
  const agendaKey = selectedDay || (inMonth ? todayKey : '')
  const agenda = agendaKey ? byDay.get(agendaKey) || [] : []
  // Khóa ngày dạng YYYY-MM-DD so sánh được theo chuỗi.
  const schedulable = (key) => Boolean(onScheduleDay) && key >= todayKey

  return (
    <div className="ic-month">
      <div className="ic-grid" role="grid" aria-label={m.interview_month_grid()}>
        <div className="ic-grid__row ic-grid__row--head" role="row">
          {names.map((name) => <span key={name} role="columnheader" className="ic-grid__weekday">{name}</span>)}
        </div>
        {Array.from({ length: monthDays.length / 7 }, (_, week) => (
          <div key={week} className="ic-grid__row" role="row">
            {monthDays.slice(week * 7, week * 7 + 7).map((day) => {
              const items = byDay.get(day.key) || []
              return (
                <div
                  key={day.key}
                  role="gridcell"
                  className="ic-cell"
                  data-outside={day.outside || undefined}
                  data-today={day.key === todayKey || undefined}
                  aria-selected={day.key === agendaKey}
                >
                  <button
                    type="button"
                    className="ic-cell__day"
                    aria-label={m.interview_day_label({
                      date: new Intl.DateTimeFormat(getIntlLocale(), { day: 'numeric', month: 'long' }).format(day.date),
                      count: items.length,
                    })}
                    onClick={() => calendar.selectDay(day.key)}
                  >
                    {day.date.getDate()}
                    {items.length > 0 && <span className="ic-cell__count" aria-hidden>{items.length}</span>}
                  </button>
                  {schedulable(day.key) && !day.outside && (
                    <button
                      type="button"
                      className="ic-cell__add"
                      aria-label={`${m.interview_schedule_day()} · ${dayTitle(day.key)}`}
                      title={m.interview_schedule_day()}
                      onClick={() => onScheduleDay(day.key)}
                    >
                      <PlusIcon aria-hidden />
                    </button>
                  )}
                  <ul className="ic-cell__chips">
                    {items.slice(0, VISIBLE_CHIPS).map((interview) => (
                      <li key={interview.public_id}>
                        <button
                          type="button"
                          className="ic-chip"
                          data-tone={interviewStatusTag(interview.display_status).tone}
                          aria-current={interview.public_id === calendar.highlightId || undefined}
                          title={`${interview.candidate?.name} · ${interview.job?.title}`}
                          onClick={() => onOpen(interview)}
                        >
                          <span className="ic-chip__time">{formatClockTime(new Date(interview.starts_at))}</span>
                          <span className="ic-chip__name">{interview.candidate?.name}</span>
                        </button>
                      </li>
                    ))}
                    {items.length > VISIBLE_CHIPS && (
                      <li>
                        <button type="button" className="ic-chip" data-more onClick={() => calendar.showDay(day.key)}>
                          {m.interview_more({ count: items.length - VISIBLE_CHIPS })}
                        </button>
                      </li>
                    )}
                  </ul>
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {agendaKey && (
        <div className="ic-agenda">
          <div className="ic-agenda__head">
            <span>
              <strong>{agendaKey === todayKey ? m.interview_today() : dayTitle(agendaKey)}</strong>
              {agenda.length > 0 && <span> · {m.interview_agenda_count({ count: agenda.length })}</span>}
            </span>
            {schedulable(agendaKey) && (
              <Button size="sm" variant="primary" icon={<PlusIcon aria-hidden />} onClick={() => onScheduleDay(agendaKey)}>
                {m.interview_schedule_day()}
              </Button>
            )}
          </div>
          <InterviewList
            interviews={agenda}
            focusId={calendar.highlightId}
            todayKey={todayKey}
            tomorrowKey={tomorrowKey}
            onOpen={onOpen}
            empty={<p className="ic-agenda__empty">{m.interview_day_empty({ date: agendaKey === todayKey ? m.interview_today() : agendaKey.split('-').reverse().join('/') })}</p>}
          />
        </div>
      )}
    </div>
  )
}
