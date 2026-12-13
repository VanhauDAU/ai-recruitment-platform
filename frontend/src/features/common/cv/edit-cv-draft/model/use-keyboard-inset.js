import { useEffect, useState } from 'react'

// Khoảng bàn phím ảo che đáy màn hình (visualViewport): neo thanh định dạng ngay trên bàn phím khi gõ.
function measure() {
  const viewport = globalThis.visualViewport
  if (!viewport) return 0
  return Math.max(0, Math.round(globalThis.innerHeight - viewport.height - viewport.offsetTop))
}

export function useKeyboardInset(enabled) {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const viewport = globalThis.visualViewport
    if (!enabled || !viewport) return undefined
    let frame = 0
    const update = () => {
      globalThis.cancelAnimationFrame(frame)
      frame = globalThis.requestAnimationFrame(() => setInset(measure()))
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      globalThis.cancelAnimationFrame(frame)
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
    }
  }, [enabled])
  return enabled ? inset : 0
}
