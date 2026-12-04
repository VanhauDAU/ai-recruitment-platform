import { m } from '@/shared/config/i18n'
import { formatDate } from '@/shared/lib/format'
import { toDateKey } from './date'

export const DATE_RANGE_PRESETS = ['today', 'last_7_days', 'last_28_days', 'this_month', 'last_month', 'all', 'custom']

const LABELS = {
  today: () => m.ui_range_today(),
  last_7_days: () => m.ui_range_last_7_days(),
  last_28_days: () => m.ui_range_last_28_days(),
  this_month: () => m.ui_range_this_month(),
  last_month: () => m.ui_range_last_month(),
  all: () => m.ui_range_all(),
  custom: () => m.ui_range_custom(),
}

export function datePresetLabel(preset) {
  return (LABELS[preset] ?? LABELS.all)()
}

const day = (base, offset) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset)

export function resolveDateRange(value, today = new Date()) {
  const preset = value?.preset || 'all'
  if (preset === 'custom') {
    return value.from ? { from: value.from, to: value.to || value.from } : { from: '', to: '' }
  }
  const ranges = {
    today: () => [today, today],
    last_7_days: () => [day(today, -6), today],
    last_28_days: () => [day(today, -27), today],
    this_month: () => [new Date(today.getFullYear(), today.getMonth(), 1), today],
    last_month: () => [new Date(today.getFullYear(), today.getMonth() - 1, 1), new Date(today.getFullYear(), today.getMonth(), 0)],
  }
  const range = ranges[preset]?.()
  return range ? { from: toDateKey(range[0]), to: toDateKey(range[1]) } : { from: '', to: '' }
}

export function dateRangeLabel(value) {
  if (value?.preset !== 'custom' || !value.from) return datePresetLabel(value?.preset)
  const to = value.to || value.from
  return to === value.from ? formatDate(value.from) : `${formatDate(value.from)} – ${formatDate(to)}`
}
