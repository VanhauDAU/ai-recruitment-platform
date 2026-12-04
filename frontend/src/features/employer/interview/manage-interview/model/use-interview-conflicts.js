import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getInterviewConflicts, interviewKeys, interviewTimeRange } from '@/entities/messaging/interview'
import { m } from '@/shared/config/i18n'
import { emailProblem } from '@/shared/lib/email-input'
import { reviewerRows, startOf } from './interview-form'

export default function useInterviewConflicts(values, { duration = Number(values.duration), exclude = '' } = {}) {
  const [openedAt] = useState(() => Date.now())
  const start = startOf(values)
  const reviewers = reviewerRows(values).map((row) => row.email).filter((email) => !emailProblem(email))
  const params = { startsAt: start?.toISOString(), duration, reviewers, exclude }
  const query = useQuery({
    queryKey: interviewKeys.conflicts(params),
    queryFn: () => getInterviewConflicts(params),
    enabled: Boolean(start) && start.getTime() > openedAt,
    staleTime: 30_000,
  })
  return query.data || []
}

export function conflictText(item) {
  const time = interviewTimeRange(item.starts_at, (new Date(item.ends_at) - new Date(item.starts_at)) / 60_000)
  const people = item.reviewers.join(', ')
  if (item.includes_me && people) return m.interview_form_conflict_mine_and({ time, people })
  if (item.includes_me) return m.interview_form_conflict_mine({ time })
  return m.interview_form_conflict({ time, people, job: item.job_title, organizer: item.organizer })
}

export function slotConflicts(conflicts, starts, duration) {
  return starts.map((start) => {
    const end = start.getTime() + duration * 60_000
    return conflicts.filter((item) => new Date(item.starts_at).getTime() < end && new Date(item.ends_at).getTime() > start.getTime())
  })
}
