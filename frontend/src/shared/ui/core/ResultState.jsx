import { CircleCheckIcon, CircleXIcon, InfoIcon, TriangleAlertIcon } from 'lucide-react'
import { cx } from '@/shared/lib/cx'
import image403 from './result/403.svg'
import image404 from './result/404.svg'
import './result.css'

const IMAGES = { 404: image404, 403: image403 }
const ICONS = {
  error: <CircleXIcon />,
  success: <CircleCheckIcon />,
  warning: <TriangleAlertIcon />,
  info: <InfoIcon />,
}

export default function ResultState({ status = 'info', icon, title, titleAs: Title = 'h1', description, action, className, children }) {
  const image = IMAGES[status]
  return (
    <div className={cx('ds-result', `ds-result--${status}`, className)}>
      {image && !icon
        ? <img src={image} alt="" aria-hidden width={252} height={294} className="ds-result__image" />
        : <span className="ds-result__icon" aria-hidden>{icon ?? ICONS[status]}</span>}
      {title && <Title className="ds-result__title">{title}</Title>}
      {description && <p className="ds-result__description">{description}</p>}
      {action && <div className="ds-result__actions">{action}</div>}
      {children}
    </div>
  )
}
