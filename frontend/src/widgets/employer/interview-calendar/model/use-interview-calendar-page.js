import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { getMyReviewLink } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import useInterviewCalendar from './use-interview-calendar'

function useReviewLinkRedirect() {
  const [searchParams, setSearchParams] = useSearchParams()
  const linkId = searchParams.get('review_link') || ''
  const query = useQuery({
    queryKey: ['review-links', 'mine', linkId],
    queryFn: () => getMyReviewLink(linkId),
    enabled: Boolean(linkId),
    retry: false,
  })
  useEffect(() => {
    if (query.data?.url) window.location.assign(query.data.url)
    if (!query.isError) return
    toast.error(m.review_link_gone())
    setSearchParams((params) => {
      const next = new URLSearchParams(params)
      next.delete('review_link')
      return next
    }, { replace: true })
  }, [query.data, query.isError, setSearchParams])
}

export default function useInterviewCalendarPage() {
  const [, setSearchParams] = useSearchParams()
  const calendar = useInterviewCalendar()
  const { focus, interviews } = calendar
  useReviewLinkRedirect()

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
