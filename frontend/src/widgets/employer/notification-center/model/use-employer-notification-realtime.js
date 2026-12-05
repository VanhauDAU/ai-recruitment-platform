import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { applicationKeys } from '@/entities/application/application'
import { interviewKeys } from '@/entities/messaging/interview'
import { employerNotificationKeys, employerNotificationOpensInNewTab } from '@/entities/notification/employer-notification'
import { useRealtimeEvents } from '@/shared/api/use-realtime'
import { announceNotice } from '@/shared/lib/incoming-notice'

const FLUSH_DELAY_MS = 250

export function useEmployerNotificationRealtime() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const pending = useRef(new Map())
  const timer = useRef(0)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const scheduleInvalidate = (keys) => {
    keys.forEach((queryKey) => pending.current.set(JSON.stringify(queryKey), queryKey))
    if (timer.current) return
    timer.current = window.setTimeout(() => {
      timer.current = 0
      const batch = [...pending.current.values()]
      pending.current.clear()
      batch.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))
    }, FLUSH_DELAY_MS)
  }

  useRealtimeEvents((event) => {
    if (event.type === 'connected') {
      queryClient.invalidateQueries({ queryKey: employerNotificationKeys.all })
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterUnreadCount() })
      scheduleInvalidate([
        interviewKeys.all,
        applicationKeys.recruiterLists(),
        applicationKeys.allReviews(),
        applicationKeys.allReviewLinks(),
      ])
      return
    }
    if (event.type === 'employer.interview.changed') {
      const keys = [interviewKeys.all, applicationKeys.recruiterLists()]
      if (event.application_public_id) {
        keys.push(
          applicationKeys.history(event.application_public_id),
          applicationKeys.reviews(event.application_public_id),
          applicationKeys.reviewLinks(event.application_public_id),
        )
      }
      scheduleInvalidate(keys)
      return
    }
    if (event.type === 'employer.review.changed') {
      const keys = [interviewKeys.all, applicationKeys.recruiterLists()]
      if (event.application_public_id) {
        keys.push(
          applicationKeys.reviews(event.application_public_id),
          applicationKeys.reviewLinks(event.application_public_id),
        )
      } else {
        keys.push(applicationKeys.allReviews(), applicationKeys.allReviewLinks())
      }
      scheduleInvalidate(keys)
      return
    }
    if (event.scope !== 'employer') return
    queryClient.invalidateQueries({ queryKey: employerNotificationKeys.all })
    if (event.type !== 'notification.created') return
    const notice = event.notification || {}
    if (notice.event_type?.startsWith('application_')) {
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterLists() })
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterUnreadCount() })
    }
    if (notice.event_type === 'application_review_submitted') {
      scheduleInvalidate([
        interviewKeys.all,
        applicationKeys.allReviews(),
        applicationKeys.allReviewLinks(),
      ])
    } else if (
      notice.event_type === 'application_withdrawn'
      || notice.event_type?.startsWith('interview_')
    ) {
      scheduleInvalidate([interviewKeys.all, applicationKeys.recruiterLists()])
    }
    const open = employerNotificationOpensInNewTab(notice.event_type)
      ? (path) => window.open(path, '_blank', 'noopener')
      : navigate
    announceNotice({ id: notice.public_id, title: notice.title, path: notice.action_path, onOpen: open })
  })
}
