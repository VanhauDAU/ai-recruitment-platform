import { describe, expect, it } from 'vitest'
import { conversion, greeting, hourGrid, periodChange, shortProvince } from './dashboard-model'

describe('admin dashboard model', () => {
  it('reports period change and has no base for brand new activity', () => {
    expect(periodChange({ current: 12, previous: 10 })).toBeCloseTo(0.2)
    expect(periodChange({ current: 5, previous: 0 })).toBeNull()
    expect(periodChange({ current: 0, previous: 0 })).toBe(0)
  })

  it('greets by time of day', () => {
    expect(greeting(new Date(2026, 10, 16, 8))).toBe('Chào buổi sáng')
    expect(greeting(new Date(2026, 10, 16, 20))).toBe('Chào buổi tối')
  })

  it('derives conversion, province names and the hour grid summary', () => {
    const rate = conversion(
      { applications: { current: 5, previous: 0 }, views: { current: 100, previous: 0 } },
      [{ applications: 1, views: 0 }, { applications: 2, views: 40 }],
    )
    expect(rate).toEqual({ current: 0.05, previous: 0, series: [0, 0.05] })
    expect(shortProvince('Thành phố Hồ Chí Minh')).toBe('Hồ Chí Minh')
    const summary = hourGrid([{ weekday: 1, hour: 10, count: 3 }, { weekday: 7, hour: 22, count: 1 }])
    expect(summary).toMatchObject({ total: 4, max: 3, busiestDay: 1, officeShare: 0.75 })
    expect(summary.grid[6][22]).toBe(1)
  })
})
