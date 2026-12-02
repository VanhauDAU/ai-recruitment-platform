import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import './overlay.css'

/**
 * Giải thích ngắn khi rê/focus vào một phần tử. Chỉ cho thông tin phụ; nút chỉ có icon đã
 * có `aria-label` + `title` nên không bắt buộc bọc Tooltip. `children` phải là phần tử
 * nhận được focus.
 */
export default function Tooltip({ content, side = 'top', delay = 300, children }) {
  if (!content) return children
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger delay={delay} render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner className="ds-positioner" side={side} sideOffset={6} collisionPadding={8}>
          <BaseTooltip.Popup className="ds-tooltip">{content}</BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  )
}
