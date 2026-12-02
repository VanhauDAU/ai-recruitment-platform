import { cx } from '@/shared/lib/cx'
import './display.css'

/** Dòng thời gian (lịch sử trạng thái, hoạt động). `items`: `[{ key, title, time?, description?, tone?, icon? }]`. */
export default function Timeline({ items = [], className }) {
  return (
    <ol className={cx('ds-timeline', className)}>
      {items.map((item) => (
        <li key={item.key} className={cx('ds-timeline__item', item.tone && `ds-timeline__item--${item.tone}`)}>
          <span className="ds-timeline__marker" aria-hidden>{item.icon ?? <span className="ds-timeline__dot" />}</span>
          <div className="ds-timeline__body">
            <p className="ds-timeline__title">{item.title}</p>
            {item.time && <p className="ds-timeline__time">{item.time}</p>}
            {item.description && <div className="ds-timeline__description">{item.description}</div>}
          </div>
        </li>
      ))}
    </ol>
  )
}
