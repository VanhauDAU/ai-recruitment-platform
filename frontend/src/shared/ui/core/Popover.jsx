import { Popover as BasePopover } from '@base-ui/react/popover'
import { cx } from '@/shared/lib/cx'
import { FieldContext } from './field-context'
import './overlay.css'

/**
 * Nội dung nổi gắn với một nút (bộ lọc, chuông thông báo, chọn ngày). `trigger` là phần tử
 * bấm được (Button/IconButton); `triggerId` khi nút cần id cố định (nhãn `<label for>`).
 * `width` px; `flush` bỏ padding cho danh sách tràn viền. `openOnHover` mở thêm khi rê chuột
 * (giải thích dài cần cả bấm/chạm trên mobile, khác Tooltip chỉ rê/focus). `bare` bỏ cả khung
 * (viền, nền, bóng) khi nội dung tự vẽ thẻ của nó.
 */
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
            {/* Nội dung nổi không thuộc Field bao quanh nút mở. */}
            <FieldContext value={null}>{children}</FieldContext>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}

/** Nút đóng popover từ bên trong nội dung. */
export const PopoverClose = BasePopover.Close
