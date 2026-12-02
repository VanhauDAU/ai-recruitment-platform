import { m } from '@/shared/config/i18n'
import { toDateKey } from '@/shared/ui/core'

export const REPEAT_DAYS = [3, 7, 14]
const pad = (value) => String(value).padStart(2, '0')
const timeKey = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`
const at = (base, days, hour) => {
  const date = new Date(base)
  date.setDate(date.getDate() + days)
  date.setHours(hour, 0, 0, 0)
  return date
}

/** Ngày + giờ địa phương ("YYYY-MM-DD", "HH:mm") → Date; thiếu một phần thì null. */
export function scheduledDate(date, time) {
  if (!date || !time) return null
  const value = new Date(`${date}T${time}`)
  return Number.isNaN(value.getTime()) ? null : value
}

/** Khung giờ người tìm việc hay lướt mạng xã hội: tối nay (hoặc tối mai nếu đã muộn), sáng và trưa mai. */
export function schedulePresets(now = new Date()) {
  const tonight = at(now, 0, 20)
  return [
    { label: m.employer_campaign_fb_preset_tonight(), value: tonight - now > 10 * 60_000 ? tonight : at(now, 1, 20) },
    { label: m.employer_campaign_fb_preset_tomorrow_morning(), value: at(now, 1, 8) },
    { label: m.employer_campaign_fb_preset_tomorrow_noon(), value: at(now, 1, 12) },
  ].map((preset) => ({ ...preset, date: toDateKey(preset.value), time: timeKey(preset.value) }))
}

/** Các lần đăng của bài: `null` là đăng ngay; đăng nhiều lần thì cộng số ngày nhắc lại từ lần đầu. */
export function plannedTimes({ timing, scheduled_date: date, scheduled_time: time, repeats = [] }, now = new Date()) {
  const first = timing === 'now' ? null : scheduledDate(date, time)
  if (timing !== 'series') return [first]
  const base = first || now
  return [first, ...repeats.map((days) => new Date(base.getTime() + days * 86_400_000))]
}
