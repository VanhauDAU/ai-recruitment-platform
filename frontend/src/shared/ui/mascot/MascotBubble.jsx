import { ArrowRight } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'

/**
 * Bong bóng thoại của robot. `bubble` = `{ text, href? , onClick? }`: có `href` là Link,
 * có `onClick` là nút, còn lại chỉ là chữ. Robot là trang trí (khối cha `aria-hidden`),
 * nên phần bấm được để `tabIndex -1`: đây là lối tắt cho chuột, nội dung tương đương đã
 * có ở chỗ khác trên trang. `onHover(true|false)` để nơi dùng dừng hẹn giờ khi rê chuột.
 * Vị trí do nơi dùng đặt qua `className`; `tail` là phía có đuôi ('left' | 'right').
 */
export default function MascotBubble({ bubble, tail = 'left', className = '', onHover }) {
  // Bong bóng biến mất khi chuột còn trên nó thì không có pointerleave: tự trả cờ.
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
