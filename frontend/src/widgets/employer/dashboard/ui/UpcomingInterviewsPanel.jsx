import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { CalendarIcon } from 'lucide-react'
import {
  getInterviews,
  interviewDateParts,
  interviewKeys,
  interviewRoundLabel,
  interviewStatusTag,
  interviewTimeRange,
} from '@/entities/messaging/interview'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { localDayKey } from '@/shared/lib/date-time'
import { EmptyState, QueryState, SkeletonText, StatusDot, TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const CALENDAR_PATH = employerAppPath('/lich-phong-van')
const DAYS_AHEAD = 14
const LIMIT = 4
// Buổi còn giữ giờ: chờ ứng viên, đã chốt, hoặc ứng viên xin đổi giờ.
const LIVE_STATUSES = 'proposed,accepted,reschedule_requested'

function upcomingParams() {
  const today = new Date()
  const last = new Date(today.getFullYear(), today.getMonth(), today.getDate() + DAYS_AHEAD - 1)
  return { date_from: localDayKey(today), date_to: localDayKey(last), status: LIVE_STATUSES }
}

/** Vài buổi phỏng vấn gần nhất của NTD; bấm một buổi mở đúng buổi đó trên trang lịch. */
export default function UpcomingInterviewsPanel() {
  const [params] = useState(upcomingParams)
  const query = useQuery({ queryKey: interviewKeys.list(params), queryFn: () => getInterviews(params) })
  const upcoming = (items) => items.filter((item) => item.display_status !== 'done').slice(0, LIMIT)

  return (
    <Panel
      flush
      title={m.employer_workspace_dash_interviews_title()}
      description={m.employer_workspace_dash_interviews_description()}
      actions={<TextLink to={CALENDAR_PATH} className="text-[13px]">{m.employer_workspace_dash_interviews_open_calendar()}</TextLink>}
    >
      <QueryState
        query={query}
        skeleton={<SkeletonText lines={4} className="p-4" />}
        isEmpty={(items) => !upcoming(items).length}
        empty={<EmptyState compact icon={<CalendarIcon />} title={m.employer_workspace_dash_interviews_empty()} />}
      >
        {(items) => (
          <ul className="m-0 list-none divide-y divide-line p-0">
            {upcoming(items).map((interview) => {
              const date = interviewDateParts(interview.starts_at)
              const status = interviewStatusTag(interview.display_status)
              return (
                <li key={interview.public_id} className="flex items-start gap-3 px-4 py-3">
                  <span aria-hidden className="flex w-10 shrink-0 flex-col items-center rounded-lg bg-subtle py-1 text-xs leading-tight text-fg-subtle">
                    {date.month}
                    <strong className="text-base font-semibold text-fg">{date.day}</strong>
                  </span>
                  <div className="min-w-0 flex-1">
                    <TextLink quiet to={`${CALENDAR_PATH}?itv=${encodeURIComponent(interview.public_id)}`} className="block truncate text-sm font-semibold">
                      {interview.candidate.name}
                    </TextLink>
                    <p className="mt-0.5 truncate text-[13px] text-fg-subtle">
                      {interviewTimeRange(interview.starts_at, interview.duration_minutes)}
                      {' · '}{interviewRoundLabel(interview)} · {interview.job.title}
                    </p>
                    <StatusDot tone={status.tone}>{status.label}</StatusDot>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </QueryState>
    </Panel>
  )
}
