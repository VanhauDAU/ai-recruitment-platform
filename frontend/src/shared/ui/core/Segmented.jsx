import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { cx } from '@/shared/lib/cx'
import './choice.css'

/**
 * Chọn một trong vài lựa chọn ngắn nằm ngang (chế độ xem, khoảng thời gian). Luôn có một
 * giá trị: bấm lại mục đang chọn không bỏ chọn. `options`: `[{ value, label, icon?, count? }]`.
 */
export default function Segmented({ options = [], value, onChange, size = 'md', block = false, className, ...props }) {
  const byKey = new Map(options.map((option) => [String(option.value), option.value]))
  return (
    <ToggleGroup
      value={value === undefined || value === null ? [] : [String(value)]}
      onValueChange={(next) => {
        if (next.length) onChange?.(byKey.get(next[0]) ?? next[0])
      }}
      className={cx('ds-segmented', size === 'sm' && 'ds-segmented--sm', block && 'ds-segmented--block', className)}
      {...props}
    >
      {options.map((option) => (
        <Toggle
          key={String(option.value)}
          value={String(option.value)}
          disabled={option.disabled}
          aria-label={option.label ? undefined : option.ariaLabel}
          className="ds-segmented__item"
        >
          {option.icon}
          {option.label}
          {option.count !== undefined && <span className="ds-segmented__count">{option.count}</span>}
        </Toggle>
      ))}
    </ToggleGroup>
  )
}
