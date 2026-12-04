import { describe, expect, it } from 'vitest'
import {
  apiOrdering,
  findCachedApplication,
  pendingNoticeOf,
  scopeBack,
  statusSteps,
  tableOrdering,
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

  it('maps the column sort of the table onto the orderings the API knows', () => {
    expect(tableOrdering('')).toBe('-applied_at')
    expect(tableOrdering('oldest')).toBe('applied_at')
    expect(tableOrdering('ai_match')).toBe('-ai_match')
    // Cột ngày đổi qua lại mới ↔ cũ; tên và mức phù hợp bấm lần hai về mặc định.
    expect(apiOrdering('', '-applied_at')).toBe('oldest')
    expect(apiOrdering('-applied_at', 'applied_at')).toBe('')
    expect(apiOrdering('candidate', '-applied_at')).toBe('name')
    expect(apiOrdering('-candidate', 'candidate')).toBe('')
    expect(apiOrdering('ai_match', '-applied_at')).toBe('ai_match')
    expect(apiOrdering('', '-ai_match')).toBe('')
  })

  it('goes back to the job or the campaign the page was opened from', () => {
    expect(scopeBack({ job: 'jb_1', campaign: '' })).toEqual({
      to: '/tuyendung/app/tin-tuyen-dung/jb_1',
      label: 'Quay lại chi tiết tin tuyển dụng',
    })
    expect(scopeBack({ job: '', campaign: 'cp_1' })).toEqual({
      to: '/tuyendung/app/chien-dich/cp_1?active_tab=apply_cv',
      label: 'Quay lại chiến dịch tuyển dụng',
    })
    expect(scopeBack({ job: '', campaign: '' })).toBeNull()
  })

  it('returns to the campaign CV tab with the filters it understands', () => {
    expect(scopeBack({ campaign: 'cp_1', job: 'jb_1', status: 'viewed', scope: 'unread', q: 'an', ordering: 'name', candidate: 'u_1' }).to)
      .toBe('/tuyendung/app/chien-dich/cp_1?active_tab=apply_cv&job=jb_1&status=viewed&scope=unread&q=an&ordering=name')
    // "Đã kết thúc" gộp nhiều trạng thái, tab chiến dịch không có lựa chọn này.
    expect(scopeBack({ campaign: 'cp_1', status: 'closed' }).to).toBe('/tuyendung/app/chien-dich/cp_1?active_tab=apply_cv')
  })
})
