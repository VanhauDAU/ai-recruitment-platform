import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import './overlay.css'

export default function Tooltip({ content, side = 'top', align = 'center', delay = 300, className, children }) {
  if (!content) return children
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger delay={delay} render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner className="ds-positioner" side={side} align={align} sideOffset={6} collisionPadding={8}>
          <BaseTooltip.Popup className={className ? `ds-tooltip ${className}` : 'ds-tooltip'}>{content}</BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  )
}
