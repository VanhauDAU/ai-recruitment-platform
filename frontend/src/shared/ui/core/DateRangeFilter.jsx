import { ChevronDown, ChevronsUpDown } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { currentSkin } from '@/shared/ui/theme/skin'
import Button from './Button'
import { parseDateKey, toDateKey } from './date'
import { DATE_RANGE_PRESETS, dateRangeLabel, datePresetLabel, resolveDateRange } from './date-range-presets'
import { useFieldControlProps } from './field-context'
import Popover from './Popover'
import { SkeletonText } from './Skeleton'
import './control.css'
import './date-range-filter.css'

// Lịch tải lười cùng react-day-picker khi mở lần đầu (như DatePicker).
const Calendar = lazy(() => import('./Calendar'))

// Lịch hai tháng kết thúc ở tháng của ngày cuối (cuối khoảng thấy rõ, tháng trước ở bên trái).
function monthFor(range, months) {
  const end = parseDateKey(range.to) ?? new Date()
  return new Date(end.getFullYear(), end.getMonth() - (months - 1), 1)
}

/** Phần trong popover: danh sách mốc, lịch chọn khoảng, Hủy/OK. */
function Panel({ value, onApply, onCancel }) {
  const months = window.innerWidth >= 640 ? 2 : 1
  const [draft, setDraft] = useState(() => ({ preset: value.preset || 'all', ...resolveDateRange(value) }))
  const [month, setMonth] = useState(() => monthFor(draft, months))
  const pick = (preset) => {
    const range = preset === 'custom' ? { from: draft.from, to: draft.to } : resolveDateRange({ preset })
    setDraft({ preset, ...range })
    if (range.to) setMonth(monthFor(range, months))
  }
  const selected = draft.from ? { from: parseDateKey(draft.from), to: parseDateKey(draft.to || draft.from) } : undefined
  const apply = () => onApply(draft.preset === 'custom'
    ? { preset: 'custom', from: draft.from, to: draft.to || draft.from }
    : { preset: draft.preset })

  return (
    <div className="ds-range-filter">
      <ul className="ds-range-filter__presets" aria-label={m.ui_range_presets()}>
        {DATE_RANGE_PRESETS.map((preset) => (
          <li key={preset}>
            <button
              type="button"
              className="ds-range-filter__preset"
              aria-pressed={draft.preset === preset}
              onClick={() => pick(preset)}
            >
              {datePresetLabel(preset)}
            </button>
          </li>
        ))}
      </ul>
      <div className="ds-range-filter__main">
        <Suspense fallback={<SkeletonText lines={6} />}>
          <Calendar
            mode="range"
            numberOfMonths={months}
            month={month}
            onMonthChange={setMonth}
            selected={selected}
            // Sửa trên lịch thì thành "Tùy chỉnh". Lần bấm đầu chọn ngày bắt đầu, lần sau chọn đầu
            // kia (đảo nếu sớm hơn); khoảng đã đủ hai đầu thì bấm tiếp bắt đầu khoảng mới.
            onSelect={(_next, clicked) => {
              const key = toDateKey(clicked)
              const extending = draft.preset === 'custom' && draft.from && draft.from === draft.to
              const [from, to] = extending ? [draft.from, key].sort() : [key, key]
              setDraft({ preset: 'custom', from, to })
            }}
          />
        </Suspense>
        <div className="ds-range-filter__footer">
          <Button size="sm" onClick={onCancel}>{m.ui_cancel()}</Button>
          <Button size="sm" variant="primary" disabled={draft.preset === 'custom' && !draft.from} onClick={apply}>
            {m.ui_ok()}
          </Button>
        </div>
      </div>
    </div>
  )
}

/**
 * Nút lọc theo thời gian kiểu "Tất cả thời gian ▾": mốc có sẵn (hôm nay, 7/28 ngày qua, tháng
 * này, tháng trước) hoặc tự chọn trên lịch, bấm OK mới áp dụng. `value`: `{ preset, from?, to? }`
 * (`from`/`to` "YYYY-MM-DD" chỉ khi `preset` là `custom`); đổi ra khoảng ngày bằng
 * `resolveDateRange`.
 */
export default function DateRangeFilter({ value = { preset: 'all' }, onChange, size = 'md', className, invalid, disabled, id, ...props }) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  const [open, setOpen] = useState(false)
  const active = value.preset && value.preset !== 'all'
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      width="auto"
      flush
      triggerId={field.id}
      disabled={field.disabled}
      trigger={(
        <button
          type="button"
          id={field.id}
          disabled={field.disabled}
          aria-describedby={field['aria-describedby']}
          aria-labelledby={field['aria-labelledby']}
          data-active={active || undefined}
          className={cx('ds-control ds-control--trigger', size !== 'md' && `ds-control--${size}`, className)}
          {...props}
        >
          <span className="ds-control__value">{dateRangeLabel(value)}</span>
          {/* Cùng mũi tên với Select đứng cạnh trên thanh lọc. */}
          {currentSkin() === 'candidate' ? <ChevronDown aria-hidden className="ds-control__chevron" /> : <ChevronsUpDown aria-hidden className="ds-control__chevron" />}
        </button>
      )}
    >
      {open && (
        <Panel
          value={value}
          onCancel={() => setOpen(false)}
          onApply={(next) => {
            onChange?.(next)
            setOpen(false)
          }}
        />
      )}
    </Popover>
  )
}
