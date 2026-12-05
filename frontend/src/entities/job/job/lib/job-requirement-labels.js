import { m } from '@/shared/config/i18n'

const WEEKDAY_LABELS = {
  1: m.job_weekday_mon,
  2: m.job_weekday_tue,
  3: m.job_weekday_wed,
  4: m.job_weekday_thu,
  5: m.job_weekday_fri,
  6: m.job_weekday_sat,
  7: m.job_weekday_sun,
}

const GENDER_LABELS = {
  any: m.job_gender_any,
  male: m.job_gender_male,
  female: m.job_gender_female,
}

function jobWeekdayLabel(day) {
  return WEEKDAY_LABELS[day]?.() ?? ''
}

export function jobWeekdayOptions() {
  return Object.keys(WEEKDAY_LABELS).map((day) => ({ value: Number(day), label: jobWeekdayLabel(day) }))
}

export function jobGenderOptions() {
  return Object.keys(GENDER_LABELS).map((value) => ({ value, label: jobGenderLabel(value) }))
}

export function jobGenderLabel(value) {
  return GENDER_LABELS[value]?.() ?? ''
}

export function jobAgeLabel({ age_min: min, age_max: max } = {}) {
  if (min && max) return m.job_age_range({ min, max })
  if (min) return m.job_age_min({ min })
  if (max) return m.job_age_max({ max })
  return ''
}

const clock = (value) => String(value || '').slice(0, 5)

export function jobScheduleDays(item, dash = ' - ') {
  if (!item?.weekday_from || !item?.weekday_to) return ''
  if (item.weekday_from === item.weekday_to) return jobWeekdayLabel(item.weekday_from)
  return `${jobWeekdayLabel(item.weekday_from)}${dash}${jobWeekdayLabel(item.weekday_to)}`
}

export function jobScheduleTime(item, dash = ' - ') {
  if (!item?.start_time) return ''
  if (!item.end_time) return clock(item.start_time)
  return `${clock(item.start_time)}${dash}${clock(item.end_time)}${item.is_overnight ? m.job_schedule_next_day() : ''}`
}
