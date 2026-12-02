import { describe, expect, it } from 'vitest'
import {
  findCachedApplication,
  initialsOf,
  pendingNoticeOf,
  statusSteps,
} from './application-workspace'

describe('application workspace model', () => {
  it('marks passed, current and remaining steps from the status timestamps', () => {
    const steps = statusSteps({ status: 'shortlisted', applied_at: 'a', viewed_at: 'b', shortlisted_at: 'c' })
    expect(steps.map((step) => step.state)).toEqual(['done', 'done', 'current', 'todo', 'todo'])
    // Hồ sơ không phù hợp dừng ở bước xa nhất đã qua; lần nộp cũ chỉ có furthest_stage.
    expect(statusSteps({ status: 'rejected', applied_at: 'a', viewed_at: 'b' }).map((step) => step.state))
      .toEqual(['done', 'done', 'todo', 'todo', 'todo'])
    expect(statusSteps({ status: 'rejected', applied_at: 'a', furthest_stage: 'interviewed' }).map((step) => step.state))
      .toEqual(['done', 'done', 'done', 'done', 'todo'])
  })

  it('finds a row in cached list pages and Kanban columns', () => {
    const row = { public_id: 'app_2' }
    const queryClient = { getQueriesData: () => [[['list'], { results: [{ public_id: 'app_1' }] }], [['kanban'], { pages: [{ results: [row] }] }]] }
    expect(findCachedApplication(queryClient, 'app_2')).toBe(row)
    expect(findCachedApplication(queryClient, 'app_3')).toBeNull()
  })

  it('exposes only the decision the recruiter can still undo', () => {
    expect(pendingNoticeOf([
      { to_status: 'viewed', can_undo: false, candidate_notice: { state: 'delivered' } },
      { to_status: 'rejected', can_undo: true, candidate_notice: { state: 'scheduled', deliver_at: '2026-11-15T10:05:00Z' } },
    ])).toEqual({ deliver_at: '2026-11-15T10:05:00Z' })
    expect(pendingNoticeOf([{ to_status: 'viewed', can_undo: false }])).toBeNull()
  })

  it('builds two-letter initials from the last words of a name', () => {
    expect(initialsOf('Lê Văn Hậu')).toBe('VH')
    expect(initialsOf('')).toBe('UV')
  })
})
