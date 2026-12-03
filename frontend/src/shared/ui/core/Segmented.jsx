import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { cx } from '@/shared/lib/cx'
import './choice.css'

// Toggle của Base UI coi '' là không có giá trị; đổi sang một khóa riêng để mục "Tất cả"
// (giá trị '') vẫn hiện trạng thái chọn.
const EMPTY = '__empty__'
const keyOf = (value) => (value === '' ? EMPTY : String(value))

/**
 * Chọn một trong vài lựa chọn ngắn nằm ngang (chế độ xem, khoảng thời gian). Luôn có một
 * giá trị: bấm lại mục đang chọn không bỏ chọn. `options`: `[{ value, label, icon?, count? }]`.
 */
export default function Segmented({ options = [], value, onChange, size = 'md', block = false, className, ...props }) {
  const byKey = new Map(options.map((option) => [keyOf(option.value), option.value]))
  return (
    <ToggleGroup
      value={value === undefined || value === null ? [] : [keyOf(value)]}
      onValueChange={(next) => {
        if (next.length) onChange?.(byKey.get(next[0]) ?? next[0])
      }}
      className={cx('ds-segmented', size !== 'md' && `ds-segmented--${size}`, block && 'ds-segmented--block', className)}
      {...props}
    >
      {options.map((option) => (
        <Toggle
          key={keyOf(option.value)}
          value={keyOf(option.value)}
          disabled={option.disabled}
          title={option.title}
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
