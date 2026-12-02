import { ChevronRightIcon } from 'lucide-react'
import { Link } from 'react-router'

export default function AnnouncementCta({ cta, onActivate }) {
  if (!cta) return null
  const className = 'announcement-strip__cta'
  const content = <>{cta.label}<ChevronRightIcon aria-hidden /></>
  if (cta.external) {
    return (
      <a
        className={className}
        href={cta.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onActivate}
      >
        {content}
      </a>
    )
  }
  return <Link className={className} to={cta.url} onClick={onActivate}>{content}</Link>
}
