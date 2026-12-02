import { describe, expect, it } from 'vitest'
import { plannedTimes, schedulePresets, scheduledDate } from './post-schedule'

describe('post schedule', () => {
  it('combines a local date and time', () => {
    expect(scheduledDate('2026-12-02', '20:00')).toEqual(new Date(2026, 11, 2, 20, 0))
    expect(scheduledDate('2026-12-02', '')).toBeNull()
  })

  it('offers tonight, or tomorrow night once it is too late', () => {
    expect(schedulePresets(new Date(2026, 11, 2, 9, 0))[0]).toMatchObject({ date: '2026-12-02', time: '20:00' })
    expect(schedulePresets(new Date(2026, 11, 2, 19, 55))[0]).toMatchObject({ date: '2026-12-03', time: '20:00' })
    expect(schedulePresets(new Date(2026, 11, 31, 9, 0))[1]).toMatchObject({ date: '2027-01-01', time: '08:00' })
  })

  it('plans one post now, one later or a series of reminders', () => {
    expect(plannedTimes({ timing: 'now' })).toEqual([null])
    const values = { scheduled_date: '2026-12-02', scheduled_time: '20:00', repeats: [3, 7] }
    expect(plannedTimes({ ...values, timing: 'later' })).toEqual([new Date(2026, 11, 2, 20)])
    expect(plannedTimes({ ...values, timing: 'series' }).map((date) => date.getDate())).toEqual([2, 5, 9])
  })
})
