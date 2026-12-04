import { describe, expect, it } from 'vitest'
import { conflictText, slotConflicts } from './use-interview-conflicts'

const busy = (from, to, extra = {}) => ({
  starts_at: new Date(2026, 11, 8, ...from).toISOString(),
  ends_at: new Date(2026, 11, 8, ...to).toISOString(),
  includes_me: false,
  reviewers: [],
  job_title: 'Tester',
  organizer: 'Lan',
  ...extra,
})

describe('interview conflicts', () => {
  it('says whose schedule clashes: yours, yours and a reviewer, or a reviewer booked by another HR', () => {
    expect(conflictText(busy([8, 30], [9, 30], { includes_me: true }))).toMatch(/của bạn$/)
    expect(conflictText(busy([8, 30], [9, 30], { includes_me: true, reviewers: ['Sếp C'] }))).toMatch(/của bạn và người chấm Sếp C$/)
    expect(conflictText(busy([8, 30], [9, 30], { reviewers: ['Sếp C'] }))).toMatch(/Sếp C đã có buổi Tester \(Lan phụ trách\)$/)
  })

  it('assigns each clash only to the interviews it overlaps', () => {
    const starts = [9, 10, 11].map((hour) => new Date(2026, 11, 8, hour, 0))
    const clash = busy([9, 30], [10, 15])
    expect(slotConflicts([clash], starts, 60).map((items) => items.length)).toEqual([1, 1, 0])
    expect(slotConflicts([busy([12, 0], [13, 0])], starts, 60).map((items) => items.length)).toEqual([0, 0, 0])
  })
})
