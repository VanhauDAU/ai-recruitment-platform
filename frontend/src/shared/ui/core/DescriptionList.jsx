import { cx } from '@/shared/lib/cx'
import './display.css'

/**
 * Cặp nhãn–giá trị (thay Descriptions). `items`: `[{ key, label, value, full? }]`; mục có
 * value rỗng bị bỏ qua trừ khi truyền `emptyValue`. `layout="inline"` đặt nhãn bên trái.
 */
export default function DescriptionList({ items = [], columns = 1, layout = 'stacked', emptyValue, className }) {
  const visible = items.filter((item) => item && (emptyValue !== undefined || (item.value !== null && item.value !== undefined && item.value !== '')))
  return (
    <dl className={cx('ds-dl', layout === 'inline' && 'ds-dl--inline', className)} style={{ '--ds-dl-columns': columns }}>
      {visible.map((item) => (
        <div key={item.key ?? item.label} className={cx('ds-dl__item', item.full && 'ds-dl__item--full')}>
          <dt className="ds-dl__term">{item.label}</dt>
          <dd className="ds-dl__value">{item.value ?? emptyValue}</dd>
        </div>
      ))}
    </dl>
  )
}
