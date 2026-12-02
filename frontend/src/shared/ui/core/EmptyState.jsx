import { Inbox } from 'lucide-react'
import { cx } from '@/shared/lib/cx'
import { MASCOT_SCENES } from '@/shared/ui/mascot/mascot-assets'
import './feedback.css'

/**
 * Trạng thái trống/không tìm thấy. `scene` (tên cảnh linh vật) cho trống lần đầu ở trang
 * lớn; `icon` cho trống trong panel/bảng; `compact` thu padding. `action` là nút gợi ý bước
 * tiếp theo (tạo mới, xóa bộ lọc). `titleAs` (vd. `h2`) khi trạng thái thay cả nội dung trang.
 */
export default function EmptyState({ title, titleAs: Title = 'p', description, icon, scene, imageSize = 120, action, compact = false, className }) {
  const image = scene ? MASCOT_SCENES[scene] ?? scene : null
  return (
    <div className={cx('ds-empty', compact && 'ds-empty--compact', className)}>
      {image
        ? <img src={image} alt="" aria-hidden loading="lazy" decoding="async" className="ds-empty__image" style={{ '--ds-empty-size': `${imageSize}px` }} />
        : <span className="ds-empty__icon" aria-hidden>{icon ?? <Inbox />}</span>}
      {title && <Title className="ds-empty__title">{title}</Title>}
      {description && <p className="ds-empty__description">{description}</p>}
      {action && <div className="ds-empty__actions">{action}</div>}
    </div>
  )
}
