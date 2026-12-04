import { X } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import './feedback.css'

/**
 * Nhãn ngắn (thay Tag). `tone`: neutral, brand, success, warning, danger, info, progress. `variant`
 * soft (mặc định) hoặc outline. `onRemove` thêm nút bỏ (bộ lọc đang áp dụng).
 */
export default function Badge({ tone = 'neutral', variant = 'soft', size = 'md', icon, onRemove, className, children, ...props }) {
  return (
    <span
      className={cx('ds-badge', tone !== 'neutral' && `ds-badge--${tone}`, variant === 'outline' && 'ds-badge--outline', size === 'lg' && 'ds-badge--lg', className)}
      {...props}
    >
      {icon}
      <span className="ds-badge__text">{children}</span>
      {onRemove && (
        <button type="button" className="ds-badge__remove" aria-label={m.ui_remove_item({ label: String(children) })} onClick={onRemove}>
          <X aria-hidden />
        </button>
      )}
    </span>
  )
}

/** Số đếm tròn (chưa đọc, số lượng) đặt cạnh nhãn menu hoặc icon; mặc định đỏ (cần xử lý), `muted` xám, `tone="brand"` màu thương hiệu. */
export function CountBadge({ count, max = 99, muted = false, tone, className, ...props }) {
  if (!count) return null
  return (
    <span className={cx('ds-count', muted && 'ds-count--muted', tone === 'brand' && 'ds-count--brand', className)} {...props}>
      {count > max ? `${max}+` : count}
    </span>
  )
}

/** Chấm màu + chữ cho trạng thái trong bảng/danh sách (nhẹ hơn Badge khi lặp nhiều dòng). */
export function StatusDot({ tone = 'neutral', className, children }) {
  return (
    <span className={cx('ds-status', tone !== 'neutral' && `ds-status--${tone}`, className)}>
      <span className="ds-status__dot" aria-hidden />
      {children}
    </span>
  )
}
