import { Popover as BasePopover } from '@base-ui/react/popover'
import { cx } from '@/shared/lib/cx'
import { FieldContext } from './field-context'
import './overlay.css'

export default function Popover({
  trigger,
  triggerId,
  disabled = false,
  openOnHover = false,
  title,
  open,
  onOpenChange,
  side = 'bottom',
  align = 'start',
  sideOffset = 6,
  width = 320,
  flush = false,
  bare = false,
  className,
  children,
}) {
  return (
    <BasePopover.Root open={open} onOpenChange={onOpenChange ? (next) => onOpenChange(next) : undefined}>
      <BasePopover.Trigger id={triggerId} disabled={disabled} openOnHover={openOnHover} delay={300} render={trigger} />
      <BasePopover.Portal>
        <BasePopover.Positioner className="ds-positioner" side={side} align={align} sideOffset={sideOffset} collisionPadding={8}>
          <BasePopover.Popup
            className={cx(bare ? 'ds-popover--bare' : 'ds-popup ds-popover', flush && 'ds-popover--flush', className)}
            style={{ '--ds-popover-width': typeof width === 'number' ? `${width}px` : width }}
          >
            {title && <BasePopover.Title className="ds-popover__title">{title}</BasePopover.Title>}
            <FieldContext value={null}>{children}</FieldContext>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}

export const PopoverClose = BasePopover.Close
