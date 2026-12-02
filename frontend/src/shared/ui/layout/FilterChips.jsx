import { cx } from '@/shared/lib/cx'
import './layout.css'

/**
 * Bộ lọc nhanh dạng chip (một lựa chọn; bấm lại để bỏ). `items`: `[{ value, label, count? }]`.
 */
export default function FilterChips({ items = [], value, onChange, label, ariaLabel, className }) {
  return (
    <div className={cx('ds-filter-chips', className)} role="group" aria-label={ariaLabel ?? label}>
      {label && <span className="ds-filter-chips__label">{label}</span>}
      {items.map((item) => {
        const active = value === item.value
        return (
          <button key={item.value} type="button" className="ds-filter-chip" aria-pressed={active} onClick={() => onChange(active ? '' : item.value)}>
            {item.label}
            {item.count !== undefined && <span className="ds-filter-chip__count">{item.count}</span>}
          </button>
        )
      })}
    </div>
  )
}
