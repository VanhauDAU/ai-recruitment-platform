import { Calendar as CalendarIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { formatDate } from '@/shared/lib/format'
import Button from './Button'
import { parseDateKey, toDateKey } from './date'
import { useFieldControlProps } from './field-context'
import Popover from './Popover'
import { SkeletonText } from './Skeleton'
import './control.css'

const Calendar = lazy(() => import('./Calendar'))

function disabledDays(min, max, disabled) {
  const rules = []
  if (min) rules.push({ before: parseDateKey(min) })
  if (max) rules.push({ after: parseDateKey(max) })
  if (disabled) rules.push(disabled)
  return rules
}

function Trigger({ label, placeholder, size, className, field, ref, ...props }) {
  return (
    <button
      ref={ref}
      type="button"
      id={field.id}
      disabled={field.disabled}
      aria-invalid={field['aria-invalid']}
      aria-describedby={field['aria-describedby']}
      data-invalid={field.invalid || undefined}
      data-disabled={field.disabled || undefined}
      className={cx('ds-control ds-control--trigger', size !== 'md' && `ds-control--${size}`, className)}
      {...props}
    >
      <CalendarIcon aria-hidden className="ds-control__chevron" />
      <span className="ds-control__value" data-placeholder={label ? undefined : ''}>{label || placeholder}</span>
    </button>
  )
}

export default function DatePicker({ value, onChange, min, max, disabledDates, placeholder = m.ui_pick_date(), allowClear = false, quickNavigation = false, size = 'md', className, invalid, disabled, id, ...props }) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  const [open, setOpen] = useState(false)
  const selected = parseDateKey(value)
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      width="auto"
      triggerId={field.id}
      disabled={field.disabled}
      trigger={(
        <Trigger
          field={field}
          size={size}
          className={className}
          placeholder={placeholder}
          label={selected ? formatDate(selected) : ''}
        />
      )}
    >
      <Suspense fallback={<SkeletonText lines={6} />}>
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected ?? (quickNavigation ? parseDateKey(max) ?? parseDateKey(min) : parseDateKey(min))}
          {...(quickNavigation && {
            captionLayout: 'dropdown',
            navLayout: 'after',
            reverseYears: true,
            startMonth: parseDateKey(min),
            endMonth: parseDateKey(max),
          })}
          disabled={disabledDays(min, max, disabledDates)}
          onSelect={(date) => {
            onChange?.(toDateKey(date))
            setOpen(false)
          }}
        />
        {allowClear && selected && (
          <div className="ds-calendar-footer">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                onChange?.('')
                setOpen(false)
              }}
            >
              {m.ui_clear()}
            </Button>
          </div>
        )}
      </Suspense>
    </Popover>
  )
}

const DAY_MS = 864e5

/** Khoảng tô màu: đang chọn thì từ mốc đầu tới ngày đang rê chuột, chưa chọn thì khoảng đã lưu. */
function shownRange(anchor, hover, committed) {
  if (!anchor) return committed
  const end = hover ?? anchor
  return end < anchor ? { from: end, to: anchor } : { from: anchor, to: end }
}

function rangeModifiers(range) {
  if (!range?.from) return {}
  const to = range.to ?? range.from
  return {
    rangeStart: range.from,
    rangeEnd: to,
    rangeMiddle: (day) => day > range.from && day < to,
  }
}

const RANGE_CLASSES = { rangeStart: 'ds-range-start', rangeEnd: 'ds-range-end', rangeMiddle: 'ds-range-middle' }

/**
 * Chọn khoảng ngày bằng hai lần bấm: lần đầu luôn bắt đầu khoảng mới (không kéo giãn khoảng cũ),
 * rê chuột thấy trước khoảng sẽ chọn, bấm lần hai đóng lại; bấm hai lần cùng một ngày là khoảng một ngày.
 */
export function DateRangePicker({ value, onChange, min, max, maxDays, placeholder = `${m.ui_date_from()} – ${m.ui_date_to()}`, size = 'md', className, invalid, disabled, id, ...props }) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState(null)
  const [hover, setHover] = useState(null)
  const committed = value?.from ? { from: parseDateKey(value.from), to: parseDateKey(value.to || value.from) } : undefined
  const label = value?.from ? `${formatDate(value.from)} – ${formatDate(value.to || value.from)}` : ''
  const shown = shownRange(anchor, hover, committed)
  const limit = maxDays && anchor
    ? [{ after: new Date(anchor.getTime() + maxDays * DAY_MS) }, { before: new Date(anchor.getTime() - maxDays * DAY_MS) }]
    : []
  const reset = () => {
    setAnchor(null)
    setHover(null)
  }
  const pick = (day) => {
    if (!anchor) {
      setAnchor(day)
      return
    }
    const range = shownRange(anchor, day)
    onChange?.({ from: toDateKey(range.from), to: toDateKey(range.to) })
    reset()
    setOpen(false)
  }
  const hint = anchor
    ? m.ui_range_pick_end({ date: formatDate(anchor) })
    : m.ui_range_pick_start()
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) reset()
      }}
      width="auto"
      triggerId={field.id}
      disabled={field.disabled}
      trigger={<Trigger field={field} size={size} className={className} placeholder={placeholder} label={label} />}
    >
      <Suspense fallback={<SkeletonText lines={6} />}>
        <Calendar
          numberOfMonths={window.innerWidth >= 640 ? 2 : 1}
          defaultMonth={committed?.from}
          disabled={[...disabledDays(min, max), ...limit]}
          modifiers={rangeModifiers(shown)}
          modifiersClassNames={RANGE_CLASSES}
          className={cx('ds-calendar', anchor && 'ds-calendar--picking')}
          onDayClick={(day, modifiers) => {
            if (!modifiers.disabled) pick(day)
          }}
          onDayMouseEnter={(day) => anchor && setHover(day)}
          footer={<p className="ds-calendar__hint" aria-live="polite">{hint}</p>}
        />
      </Suspense>
    </Popover>
  )
}
