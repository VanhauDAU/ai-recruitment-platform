import { useId } from 'react'
import { cx } from '@/shared/lib/cx'
import './layout.css'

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
