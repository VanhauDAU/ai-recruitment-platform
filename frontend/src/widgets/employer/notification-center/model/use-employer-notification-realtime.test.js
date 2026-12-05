import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { createElement } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applicationKeys } from '@/entities/application/application'
import { interviewKeys } from '@/entities/messaging/interview'
import { employerNotificationKeys } from '@/entities/notification/employer-notification'
import { useEmployerNotificationRealtime } from './use-employer-notification-realtime'

const { realtime, announce } = vi.hoisted(() => ({
  realtime: { handler: null },
  announce: vi.fn(),
}))

vi.mock('@/shared/api/use-realtime', () => ({
  useRealtimeEvents: (handler) => {
    realtime.handler = handler
  },
}))
vi.mock('@/shared/lib/incoming-notice', () => ({
  announceNotice: (...args) => announce(...args),
}))

function setup() {
  const queryClient = new QueryClient()
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue()
  const wrapper = ({ children }) => createElement(
    QueryClientProvider,
    { client: queryClient },
    createElement(MemoryRouter, null, children),
  )
  renderHook(() => useEmployerNotificationRealtime(), { wrapper })
  const invalidated = () => invalidate.mock.calls.map(([{ queryKey }]) => queryKey)
  return { invalidate, invalidated }
}

const emit = (event) => act(() => realtime.handler(event))

describe('useEmployerNotificationRealtime', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    announce.mockReset()
  })
  afterEach(() => vi.useRealTimers())

  it('invalidates interviews, lists, history and reviews once per burst on interview changes', () => {
    const { invalidate, invalidated } = setup()

    emit({ type: 'employer.interview.changed', application_public_id: 'app_1', interview_public_id: 'itv_1' })
    emit({ type: 'employer.interview.changed', application_public_id: 'app_1', interview_public_id: 'itv_1' })
    expect(invalidate).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(300))

    expect(invalidated()).toEqual([
      interviewKeys.all,
      applicationKeys.recruiterLists(),
      applicationKeys.history('app_1'),
      applicationKeys.reviews('app_1'),
      applicationKeys.reviewLinks('app_1'),
    ])
  })

  it('invalidates reviews and interviews on review changes', () => {
    const { invalidated } = setup()

    emit({ type: 'employer.review.changed', application_public_id: 'app_2', interview_public_id: 'itv_2' })
    act(() => vi.advanceTimersByTime(300))

    expect(invalidated()).toEqual([
      interviewKeys.all,
      applicationKeys.recruiterLists(),
      applicationKeys.reviews('app_2'),
      applicationKeys.reviewLinks('app_2'),
    ])
  })

  it('falls back to all review prefixes when review change has no application id', () => {
    const { invalidated } = setup()

    emit({ type: 'employer.review.changed' })
    act(() => vi.advanceTimersByTime(300))

    expect(invalidated()).toEqual([
      interviewKeys.all,
      applicationKeys.recruiterLists(),
      applicationKeys.allReviews(),
      applicationKeys.allReviewLinks(),
    ])
  })

  it('catches up notifications, interviews and reviews on reconnect', () => {
    const { invalidated } = setup()

    emit({ type: 'connected' })
    act(() => vi.advanceTimersByTime(300))

    expect(invalidated()).toEqual([
      employerNotificationKeys.all,
      applicationKeys.recruiterUnreadCount(),
      interviewKeys.all,
      applicationKeys.recruiterLists(),
      applicationKeys.allReviews(),
      applicationKeys.allReviewLinks(),
    ])
  })

  it('refreshes interviews and announces notice on interview notification events', () => {
    const { invalidated } = setup()

    emit({
      type: 'notification.created',
      scope: 'employer',
      notification: {
        public_id: 'eno_1',
        event_type: 'interview_review_requested',
        title: 'Mời bạn đánh giá buổi phỏng vấn',
        action_path: '/tuyendung/app/lich-phong-van?itv=itv_1&review=1',
      },
    })
    act(() => vi.advanceTimersByTime(300))

    expect(invalidated()).toEqual([
      employerNotificationKeys.all,
      interviewKeys.all,
      applicationKeys.recruiterLists(),
    ])
    expect(announce).toHaveBeenCalledTimes(1)
  })
})
