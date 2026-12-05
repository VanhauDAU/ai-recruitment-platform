import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import useInterviewCalendar from './use-interview-calendar'

export default function useInterviewCalendarPage() {
  const [, setSearchParams] = useSearchParams()
  const calendar = useInterviewCalendar()
  const { focus, interviews } = calendar

  const siblings = useMemo(() => {
    const seen = new Map()
    for (const item of [focus, ...interviews]) {
      if (item?.access === 'organizer' && item.application_public_id && !seen.has(item.application_public_id)) {
        seen.set(item.application_public_id, {
          public_id: item.application_public_id,
          job: item.job.public_id,
          candidate: item.candidate.public_id,
        })
      }
    }
    return [...seen.values()]
  }, [focus, interviews])

  useEffect(() => {
    if (focus?.access !== 'organizer' || !focus.application_public_id) return
    setSearchParams((params) => {
      const next = new URLSearchParams(params)
      next.delete('itv')
      if (next.has('review')) next.set('review', focus.public_id)
      next.set('application', focus.application_public_id)
      next.set('tab', 'interviews')
      return next
    }, { replace: true })
  }, [focus, setSearchParams])

  return { ...calendar, siblings }
}
