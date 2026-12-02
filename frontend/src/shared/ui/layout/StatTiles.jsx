import { cx } from '@/shared/lib/cx'
import './layout.css'

/**
 * Ô số liệu trên đầu danh sách. Có `onChange` thì mỗi ô là nút lọc (`aria-pressed`).
 * `items`: `[{ key, value, label, count, icon?, hint? }]`.
 */
export default function StatTiles({ items = [], value, onChange, ariaLabel, className }) {
  return (
    <div className={cx('ds-stat-tiles', className)} role={onChange ? 'group' : undefined} aria-label={ariaLabel}>
      {items.map((item) => {
        const content = (
          <>
            <span className="ds-stat__label">{item.icon}{item.label}</span>
            <span className="ds-stat__value">{item.count ?? '—'}</span>
            {item.hint && <span className="ds-stat__hint">{item.hint}</span>}
          </>
        )
        if (!onChange) return <div key={item.key} className="ds-stat">{content}</div>
        const active = value === item.value
        return (
          <button key={item.key} type="button" className="ds-stat" aria-pressed={active} onClick={() => onChange(active ? '' : item.value)}>
            {content}
          </button>
        )
      })}
    </div>
  )
}
