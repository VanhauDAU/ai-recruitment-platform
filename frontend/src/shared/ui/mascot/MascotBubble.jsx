import { ArrowRight } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'

export default function MascotBubble({ bubble, tail = 'left', className = '', onHover }) {
  useEffect(() => () => onHover?.(false), [onHover])
  const hoverProps = onHover
    ? { onPointerEnter: () => onHover(true), onPointerLeave: () => onHover(false) }
    : {}
  const actionClass = `procv-mascot-bubble procv-mascot-bubble--action ${className}`
  const content = (
    <>
      {bubble.text}
      <ArrowRight aria-hidden className="procv-mascot-bubble__icon" />
    </>
  )

  if (bubble.href) {
    return (
      <Link to={bubble.href} tabIndex={-1} data-tail={tail} className={actionClass} {...hoverProps}>
        {content}
      </Link>
    )
  }
  if (bubble.onClick) {
    return (
      <button type="button" tabIndex={-1} data-tail={tail} className={actionClass} onClick={bubble.onClick} {...hoverProps}>
        {content}
      </button>
    )
  }
  return (
    <span data-tail={tail} className={`procv-mascot-bubble ${className}`}>
      {bubble.text}
    </span>
  )
}
