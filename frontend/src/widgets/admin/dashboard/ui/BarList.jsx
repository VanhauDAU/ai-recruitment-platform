import { formatNumber } from '@/shared/lib/format'

/**
 * Danh sách thanh ngang một màu (độ lớn), mỗi dòng: nhãn, số chính, ghi chú phụ và thanh tỷ lệ
 * với dòng lớn nhất. `items`: `[{ key, label, value, note? }]`.
 */
export default function BarList({ items, unit, empty }) {
  if (!items.length) return <p className="adash-empty">{empty}</p>
  const max = Math.max(1, ...items.map((item) => item.value))
  return (
    <ol className="adash-bars">
      {items.map((item) => (
        <li key={item.key} className="adash-bar">
          <span className="adash-bar__label" title={item.label}>{item.label}</span>
          <span className="adash-bar__value">
            <strong>{formatNumber(item.value)}</strong> {unit}
            {item.note && <span className="adash-bar__note">{item.note}</span>}
          </span>
          <span className="adash-bar__track" aria-hidden>
            <span className="adash-bar__fill" style={{ width: `${Math.max((item.value / max) * 100, 1.5)}%` }} />
          </span>
        </li>
      ))}
    </ol>
  )
}
