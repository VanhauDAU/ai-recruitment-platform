import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getInterviewConflicts, interviewKeys, interviewTimeRange } from '@/entities/messaging/interview'
import { m } from '@/shared/config/i18n'
import { startOf } from './interview-form'

/**
 * Buổi còn hiệu lực của bạn và đồng nghiệp đã chọn chồng lên khung giờ của form
 * (`duration` phút từ giờ bắt đầu). Chỉ dò khi giờ còn ở tương lai so với lúc mở form.
 */
export default function useInterviewConflicts(values, { duration = Number(values.duration), exclude = '' } = {}) {
  const [openedAt] = useState(() => Date.now())
  const start = startOf(values)
  const params = { startsAt: start?.toISOString(), duration, interviewers: values.interviewers, exclude }
  const query = useQuery({
    queryKey: interviewKeys.conflicts(params),
    queryFn: () => getInterviewConflicts(params),
    enabled: Boolean(start) && start.getTime() > openedAt,
    staleTime: 30_000,
  })
  return query.data || []
}

/** "Trùng 08:30–09:30 với lịch của bạn" / "… của bạn và Lan" / "… của đồng nghiệp Lan". */
export function conflictText(item) {
  const time = interviewTimeRange(item.starts_at, (new Date(item.ends_at) - new Date(item.starts_at)) / 60_000)
  const people = (item.colleagues || []).join(', ')
  if (item.includes_me && people) return m.interview_form_conflict_mine_and({ time, people })
  if (item.includes_me) return m.interview_form_conflict_mine({ time })
  return m.interview_form_conflict({ time, people: people || item.people.join(', ') })
}

/** Buổi trùng của từng hồ sơ khi đặt nhiều hồ sơ: chỉ buổi chồng lên đúng giờ của hồ sơ đó. */
export function slotConflicts(conflicts, starts, duration) {
  return starts.map((start) => {
    const end = start.getTime() + duration * 60_000
    return conflicts.filter((item) => new Date(item.starts_at).getTime() < end && new Date(item.ends_at).getTime() > start.getTime())
  })
}
