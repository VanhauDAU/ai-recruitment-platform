import { Inbox } from 'lucide-react'
import { cx } from '@/shared/lib/cx'
import { MASCOT_SCENES } from '@/shared/ui/mascot/mascot-assets'
import emptyDefault from './result/empty-default.svg'
import emptySimple from './result/empty-simple.svg'
import './feedback.css'

export default function EmptyState({ title, titleAs: Title = 'p', description, icon, scene, illustration, imageSize = 120, action, compact = false, className }) {
  const image = scene ? MASCOT_SCENES[scene] ?? scene : null
  if (illustration) {
    return (
      <div className={cx('ds-empty-plain', `ds-empty-plain--${illustration}`, className)}>
        <div className="ds-empty-plain__image"><img src={illustration === 'simple' ? emptySimple : emptyDefault} alt="" aria-hidden /></div>
        {title && <Title className="ds-empty__title">{title}</Title>}
        {description && <div className="ds-empty-plain__description">{description}</div>}
        {action && <div className="ds-empty-plain__footer">{action}</div>}
      </div>
    )
  }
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
