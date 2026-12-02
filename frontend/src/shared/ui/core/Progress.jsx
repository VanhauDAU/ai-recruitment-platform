import { cx } from '@/shared/lib/cx'
import './feedback.css'

/** Thanh tiến độ 0–100. `showValue` hiện "%"; `label` là tên đọc cho trình đọc màn hình. */
export default function Progress({ value = 0, tone = 'brand', showValue = false, label, className }) {
  const percent = Math.max(0, Math.min(100, Math.round(Number(value) || 0)))
  return (
    <div className={cx('ds-progress', tone !== 'brand' && `ds-progress--${tone}`, className)}>
      <div className="ds-progress__track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <div className="ds-progress__bar" style={{ width: `${percent}%` }} />
      </div>
      {showValue && <span className="ds-progress__value">{percent}%</span>}
    </div>
  )
}
