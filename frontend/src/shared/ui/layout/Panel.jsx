import { useId } from 'react'
import { cx } from '@/shared/lib/cx'
import './layout.css'

/**
 * Khối nội dung có viền (thay Card). Không lồng Panel trong Panel: phân nhóm bên trong dùng
 * tiêu đề phụ hoặc đường kẻ. `flush` bỏ padding thân (bảng, danh sách tràn viền). Có `title` thì
 * khối là vùng mang tên tiêu đề (`aria-labelledby`), trừ khi nơi dùng tự đặt nhãn. Không có
 * `children` thì chỉ còn đầu khối (khối thu gọn).
 */
export default function Panel({ title, description, actions, footer, flush = false, as: Tag = 'section', className, bodyClassName, children, ...props }) {
  const titleId = useId()
  const hasHeader = title || description || actions
  const labelled = title && !props['aria-label'] && !props['aria-labelledby']
  return (
    <Tag className={cx('ds-panel', className)} aria-labelledby={labelled ? titleId : undefined} {...props}>
      {hasHeader && (
        <div className={cx('ds-panel__header', !flush && !description && 'ds-panel__header--plain')}>
          <div>
            {title && <h2 id={titleId} className="ds-panel__title">{title}</h2>}
            {description && <p className="ds-panel__description">{description}</p>}
          </div>
          {actions && <div className="ds-panel__actions">{actions}</div>}
        </div>
      )}
      {children != null && children !== false && (
        <div className={cx('ds-panel__body', flush && 'ds-panel__body--flush', bodyClassName)}>{children}</div>
      )}
      {footer && <div className="ds-panel__footer">{footer}</div>}
    </Tag>
  )
}
