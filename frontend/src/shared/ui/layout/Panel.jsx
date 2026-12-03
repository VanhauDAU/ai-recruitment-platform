import { cx } from '@/shared/lib/cx'
import './layout.css'

/**
 * Khối nội dung có viền (thay Card). Không lồng Panel trong Panel: phân nhóm bên trong dùng
 * tiêu đề phụ hoặc đường kẻ. `flush` bỏ padding thân (bảng, danh sách tràn viền).
 */
export default function Panel({ title, description, actions, footer, flush = false, as: Tag = 'section', className, bodyClassName, children, ...props }) {
  const hasHeader = title || actions
  return (
    <Tag className={cx('ds-panel', className)} {...props}>
      {hasHeader && (
        <div className={cx('ds-panel__header', !flush && !description && 'ds-panel__header--plain')}>
          <div>
            {title && <h2 className="ds-panel__title">{title}</h2>}
            {description && <p className="ds-panel__description">{description}</p>}
          </div>
          {actions && <div className="ds-panel__actions">{actions}</div>}
        </div>
      )}
      <div className={cx('ds-panel__body', flush && 'ds-panel__body--flush', bodyClassName)}>{children}</div>
      {footer && <div className="ds-panel__footer">{footer}</div>}
    </Tag>
  )
}
