import { cx } from '@/shared/lib/cx'
import './layout.css'

export default function StickyActions({ status, className, children }) {
  return (
    <div className={cx('ds-sticky-actions', className)}>
      {status && <span className="ds-sticky-actions__status" aria-live="polite">{status}</span>}
      {children}
    </div>
  )
}
