import { describe, expect, it } from 'vitest'
import { dayKey, groupByDay, listRange, monthGrid, parseMonth } from './calendar-range'

const today = new Date(2026, 11, 2) // Thứ Tư 02/12/2026

describe('calendar ranges', () => {
  it('computes the list ranges from today', () => {
    const range = (name, extra) => {
      const { from, to } = listRange(name, { today, ...extra })
      return [dayKey(from), dayKey(to)]
    }
    expect(range('today')).toEqual(['2026-12-02', '2026-12-02'])
    expect(range('week')).toEqual(['2026-11-30', '2026-12-06'])
    expect(range('month')).toEqual(['2026-12-01', '2026-12-31'])
    expect(range('next30')).toEqual(['2026-12-02', '2026-12-31'])
    expect(range('custom', { from: '2026-12-10', to: '2026-12-05' })).toEqual(['2026-12-10', '2026-12-10'])
  })

  it('builds whole weeks around a month', () => {
    const days = monthGrid(parseMonth('2026-12'))
    expect(days[0].key).toBe('2026-11-30')
    expect(days.at(-1).key).toBe('2027-01-03')
    expect(days.length % 7).toBe(0)
    expect(days[0].outside).toBe(true)
  })

  it('groups interviews by day in time order', () => {
    const groups = groupByDay([
      { public_id: 'b', starts_at: new Date(2026, 11, 3, 14).toISOString() },
      { public_id: 'a', starts_at: new Date(2026, 11, 3, 9).toISOString() },
      { public_id: 'c', starts_at: new Date(2026, 11, 2, 9).toISOString() },
    ])
    expect(groups.map((group) => [group.key, group.items.map((item) => item.public_id)])).toEqual([
      ['2026-12-02', ['c']],
      ['2026-12-03', ['a', 'b']],
    ])
  })
})
