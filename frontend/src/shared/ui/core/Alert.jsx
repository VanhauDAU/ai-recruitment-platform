import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { IconButton } from './Button'
import './feedback.css'

const ICONS = { info: Info, success: CircleCheck, warning: TriangleAlert, danger: CircleAlert, neutral: Info }

/**
 * Thông báo trong trang. Mặc định một dòng (`title`); `children` là mô tả thêm. `action` đặt
 * nút bên phải. Mỗi vùng chỉ nên có một Alert — gộp các cảnh báo cùng chỗ thành danh sách.
 * Lỗi danger dùng `role="alert"`, còn lại `status`.
 */
export default function Alert({ tone = 'info', title, icon, action, onClose, className, children }) {
  const Icon = ICONS[tone] ?? Info
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('ds-alert', tone !== 'neutral' && `ds-alert--${tone}`, className)}>
      <span className="ds-alert__icon" aria-hidden>{icon ?? <Icon />}</span>
      <div className="ds-alert__body">
        {title && <p className="ds-alert__title">{title}</p>}
        {children && <div className="ds-alert__description">{children}</div>}
      </div>
      {(action || onClose) && (
        <div className="ds-alert__action">
          {action}
          {onClose && (
            <IconButton label={m.ui_close()} size="sm" onClick={onClose}>
              <X aria-hidden />
            </IconButton>
          )}
        </div>
      )}
    </div>
  )
}
