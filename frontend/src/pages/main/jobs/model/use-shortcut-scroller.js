import { useEffect, useRef, useState } from 'react'

/**
 * Dải "Khám phá nhanh" cuộn ngang: đo xem còn cuộn được trái/phải để hiện nút mũi tên.
 * `remountKey` đổi khi dải bị gỡ/dựng lại, để gắn lại listener vào phần tử mới.
 */
export default function useShortcutScroller(remountKey) {
  const scrollerRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return undefined
    const update = () => {
      setCanScrollLeft(el.scrollLeft > 4)
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [remountKey])

  function scroll(direction) {
    scrollerRef.current?.scrollBy({ left: direction * 320, behavior: 'smooth' })
  }

  return { scrollerRef, canScrollLeft, canScrollRight, scroll }
}
