// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cancelInterview,
  exportInterviews,
  exportInterviewsPdf,
  getInterviewConflicts,
  getInterviews,
  respondToInterview,
  scheduleApplicationInterview,
  scheduleApplicationInterviews,
  scheduleInterview,
  updateInterview,
} from './interview.api'

const { get, post, patch } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }))

vi.mock('@/shared/api/client', () => ({ default: { get, post, patch } }))

describe('interview API', () => {
  beforeEach(() => {
    for (const fn of [get, post, patch]) fn.mockReset().mockResolvedValue({ data: { ok: true } })
  })

  it('schedules from an application or a conversation and edits details', async () => {
    await scheduleApplicationInterview({ application: 'app_1', mode: 'online' })
    expect(post).toHaveBeenLastCalledWith('/employer/interviews/', { application: 'app_1', mode: 'online' })
    await scheduleApplicationInterviews({ mode: 'online', slots: [{ application: 'app_1', starts_at: 'x' }] })
    expect(post).toHaveBeenLastCalledWith('/employer/interviews/batch/', { mode: 'online', slots: [{ application: 'app_1', starts_at: 'x' }] })
    await scheduleInterview('cnv_1', { mode: 'onsite' })
    expect(post).toHaveBeenLastCalledWith('/employer/conversations/cnv_1/interviews/', { mode: 'onsite' })
    await updateInterview('itv_1', { note: 'x' })
    expect(patch).toHaveBeenLastCalledWith('/employer/interviews/itv_1/', { note: 'x' })
  })

  it('cancels and answers, sending a note only when given', async () => {
    await cancelInterview('itv_1')
    expect(post).toHaveBeenLastCalledWith('/employer/interviews/itv_1/cancel/', {})
    await cancelInterview('itv_1', 'Đổi lịch')
    expect(post).toHaveBeenLastCalledWith('/employer/interviews/itv_1/cancel/', { note: 'Đổi lịch' })
    await respondToInterview('itv_1', { action: 'accept' })
    expect(post).toHaveBeenLastCalledWith('/candidate/interviews/itv_1/respond/', { action: 'accept' })
    await respondToInterview('itv_1', { action: 'reschedule', note: 'Chiều thứ Sáu' })
    expect(post).toHaveBeenLastCalledWith('/candidate/interviews/itv_1/respond/', { action: 'reschedule', note: 'Chiều thứ Sáu' })
  })

  it('reads the calendar and the busy slots with flat query params', async () => {
    await getInterviews({ date_from: '2026-12-01', date_to: '2026-12-31' })
    expect(get).toHaveBeenLastCalledWith('/employer/interviews/', { params: { date_from: '2026-12-01', date_to: '2026-12-31' } })
    await getInterviewConflicts({ startsAt: '2026-12-03T03:30:00.000Z', duration: 60, reviewers: ['sep@partner.vn', 'an@partner.vn'] })
    expect(get).toHaveBeenLastCalledWith('/employer/interviews/conflicts/', {
      params: { starts_at: '2026-12-03T03:30:00.000Z', duration_minutes: 60, reviewers: 'sep@partner.vn,an@partner.vn', exclude: undefined },
    })
  })

  it('exports Excel directly and polls PDF until ready', async () => {
    vi.useFakeTimers()
    try {
      post.mockResolvedValueOnce({ data: 'xlsx-blob' })
      expect(await exportInterviews({ date_from: '2026-12-01', date_to: '2026-12-07' })).toBe('xlsx-blob')
      expect(post).toHaveBeenLastCalledWith(
        '/employer/interviews/export/',
        { date_from: '2026-12-01', date_to: '2026-12-07' },
        { responseType: 'blob' },
      )

      post.mockResolvedValueOnce({ data: { token: 'tok_1', status: 'pending' } })
      get
        .mockResolvedValueOnce({ data: { status: 'pending' } })
        .mockResolvedValueOnce({ data: { status: 'ready' } })
        .mockResolvedValueOnce({ data: 'pdf-blob' })

      const pending = exportInterviewsPdf({ date_from: '2026-12-01', date_to: '2026-12-07', reviewer_email: 'sep@partner.vn' })
      await vi.advanceTimersByTimeAsync(2000)
      expect(await pending).toBe('pdf-blob')
      expect(get).toHaveBeenLastCalledWith('/employer/interviews/export/pdf/tok_1/', {
        params: { download: 1 },
        responseType: 'blob',
      })
    } finally {
      vi.useRealTimers()
    }
  })
})
