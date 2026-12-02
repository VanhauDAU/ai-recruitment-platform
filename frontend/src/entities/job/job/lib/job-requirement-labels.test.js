import { describe, expect, it } from 'vitest'
import {
  jobAgeLabel,
  jobGenderLabel,
  jobScheduleDays,
  jobScheduleTime,
  jobWeekdayOptions,
} from './job-requirement-labels'

describe('job requirement labels', () => {
  it('names weekdays, genders and age limits', () => {
    expect(jobWeekdayOptions()).toHaveLength(7)
    expect(jobWeekdayOptions()[6]).toEqual({ value: 7, label: 'Chủ nhật' })
    expect(jobGenderLabel('female')).toBe('Nữ')
    expect(jobGenderLabel('unknown')).toBe('')
    expect(jobAgeLabel({ age_min: 22, age_max: 35 })).toBe('22–35 tuổi')
    expect(jobAgeLabel({ age_min: 22 })).toBe('Từ 22 tuổi')
    expect(jobAgeLabel({ age_max: 35 })).toBe('Đến 35 tuổi')
    expect(jobAgeLabel({})).toBe('')
  })

  it('describes a schedule with the separator each surface uses', () => {
    const item = { weekday_from: 1, weekday_to: 5, start_time: '08:30:00', end_time: '17:30:00' }
    expect(jobScheduleDays(item)).toBe('Thứ 2 - Thứ 6')
    expect(jobScheduleDays(item, '–')).toBe('Thứ 2–Thứ 6')
    expect(jobScheduleDays({ weekday_from: 7, weekday_to: 7 })).toBe('Chủ nhật')
    expect(jobScheduleDays({ note: 'Linh hoạt' })).toBe('')
    expect(jobScheduleTime(item)).toBe('08:30 - 17:30')
    expect(jobScheduleTime({ ...item, is_overnight: true }, '–')).toBe('08:30–17:30 hôm sau')
    expect(jobScheduleTime({ start_time: '08:30' })).toBe('08:30')
    expect(jobScheduleTime({})).toBe('')
  })
})
