import { describe, expect, it } from 'vitest'
import { conflictText, slotConflicts } from './use-interview-conflicts'

const busy = (from, to, extra = {}) => ({
  starts_at: new Date(2026, 11, 8, ...from).toISOString(),
  ends_at: new Date(2026, 11, 8, ...to).toISOString(),
  people: ['Hậu'],
  includes_me: false,
  colleagues: [],
  ...extra,
})

describe('interview conflicts', () => {
  it('says whose schedule clashes: yours, yours and a colleague, or a colleague', () => {
    expect(conflictText(busy([8, 30], [9, 30], { includes_me: true }))).toMatch(/của bạn$/)
    expect(conflictText(busy([8, 30], [9, 30], { includes_me: true, colleagues: ['Lan'] }))).toMatch(/của bạn và Lan$/)
    expect(conflictText(busy([8, 30], [9, 30], { colleagues: ['Lan'] }))).toMatch(/đồng nghiệp Lan$/)
  })

  it('assigns each clash only to the interviews it overlaps', () => {
    const starts = [9, 10, 11].map((hour) => new Date(2026, 11, 8, hour, 0))
    const clash = busy([9, 30], [10, 15])
    expect(slotConflicts([clash], starts, 60).map((items) => items.length)).toEqual([1, 1, 0])
    expect(slotConflicts([busy([12, 0], [13, 0])], starts, 60).map((items) => items.length)).toEqual([0, 0, 0])
  })
})
