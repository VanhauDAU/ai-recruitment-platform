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

/**
 * Chọn một ngày. `value`/`onChange` dùng chuỗi "YYYY-MM-DD" ('' khi trống); `min`/`max`
 * cùng dạng; `allowClear` hiện nút xóa. Lịch tải lười khi mở lần đầu.
 */
export default function DatePicker({ value, onChange, min, max, disabledDates, placeholder = m.ui_pick_date(), allowClear = false, size = 'md', className, invalid, disabled, id, ...props }) {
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
          defaultMonth={selected ?? parseDateKey(min)}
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

/**
 * Chọn khoảng ngày. `value` là `{ from, to }` dạng "YYYY-MM-DD"; `onChange` gọi khi đã đủ
 * hai đầu. `maxDays` giới hạn độ dài khoảng.
 */
export function DateRangePicker({ value, onChange, min, max, maxDays, placeholder = `${m.ui_date_from()} – ${m.ui_date_to()}`, size = 'md', className, invalid, disabled, id, ...props }) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(null)
  const range = draft ?? (value?.from ? { from: parseDateKey(value.from), to: parseDateKey(value.to) } : undefined)
  const label = value?.from ? `${formatDate(value.from)} – ${formatDate(value.to || value.from)}` : ''
  const limit = maxDays && draft?.from && !draft.to
    ? [{ after: new Date(draft.from.getTime() + maxDays * 864e5) }, { before: new Date(draft.from.getTime() - maxDays * 864e5) }]
    : []
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setDraft(null)
      }}
      width="auto"
      triggerId={field.id}
      disabled={field.disabled}
      trigger={<Trigger field={field} size={size} className={className} placeholder={placeholder} label={label} />}
    >
      <Suspense fallback={<SkeletonText lines={6} />}>
        <Calendar
          mode="range"
          numberOfMonths={window.innerWidth >= 640 ? 2 : 1}
          selected={range}
          defaultMonth={range?.from}
          disabled={[...disabledDays(min, max), ...limit]}
          onSelect={(next) => {
            setDraft(next ?? null)
            if (next?.from && next?.to && next.from.getTime() !== next.to.getTime()) {
              onChange?.({ from: toDateKey(next.from), to: toDateKey(next.to) })
              setDraft(null)
              setOpen(false)
            }
          }}
        />
      </Suspense>
    </Popover>
  )
}
