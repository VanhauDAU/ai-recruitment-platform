import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import './overlay.css'

/**
 * Giải thích ngắn khi rê/focus vào một phần tử. Chỉ cho thông tin phụ; nút chỉ có icon đã
 * có `aria-label` + `title` nên không bắt buộc bọc Tooltip. `children` phải là phần tử
 * nhận được focus. `align` start/center/end; `className` cho khung nổi (vd. bề rộng cố định).
 */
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
