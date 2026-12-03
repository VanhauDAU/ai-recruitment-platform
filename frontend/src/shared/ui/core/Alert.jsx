import { CircleAlert, CircleCheck, CircleX, Info, TriangleAlert, X } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { currentSkin } from '@/shared/ui/theme/skin'
import { IconButton } from './Button'
import './feedback.css'

const ICONS = { info: Info, success: CircleCheck, warning: TriangleAlert, danger: CircleAlert, neutral: Info }
// Cổng ứng viên giữ icon tròn đặc như Alert antd cũ.
const CANDIDATE_ICONS = { info: Info, success: CircleCheck, warning: CircleAlert, danger: CircleX, neutral: Info }

/**
 * Thông báo trong trang. Mặc định một dòng (`title`); `children` là mô tả thêm. `action` đặt
 * nút bên phải. Mỗi vùng chỉ nên có một Alert — gộp các cảnh báo cùng chỗ thành danh sách.
 * Lỗi danger dùng `role="alert"`, còn lại `status`.
 */
export default function Alert({ tone: toneProp = 'info', title, description, icon, action, onClose, className, children }) {
  const tone = toneProp === 'error' ? 'danger' : toneProp
  const body = children ?? description
  const candidate = currentSkin() === 'candidate'
  const Icon = (candidate ? CANDIDATE_ICONS : ICONS)[tone] ?? Info
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('ds-alert', tone !== 'neutral' && `ds-alert--${tone}`, className)}>
      <span className="ds-alert__icon" aria-hidden>{icon ?? (candidate ? <Icon fill="currentColor" stroke="#fff" /> : <Icon />)}</span>
      <div className="ds-alert__body">
        {title && <p className="ds-alert__title">{title}</p>}
        {body && <div className="ds-alert__description">{body}</div>}
      </div>
      {action && <div className="ds-alert__action">{action}</div>}
      {onClose && (
        <IconButton label={m.ui_close()} size="sm" className="ds-alert__close" onClick={onClose}>
          <X aria-hidden />
        </IconButton>
      )}
    </div>
  )
}
