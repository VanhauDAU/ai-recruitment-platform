import { cx } from '@/shared/lib/cx'
import './layout.css'

/** Thanh nút lưu dính đáy form dài; `status` bên trái ("Đã lưu lúc 10:20", "Có thay đổi chưa lưu"). */
export default function StickyActions({ status, className, children }) {
  return (
    <div className={cx('ds-sticky-actions', className)}>
      {status && <span className="ds-sticky-actions__status" aria-live="polite">{status}</span>}
      {children}
    </div>
  )
}
