import { useEffect } from 'react'
import { prefersReducedMotion } from '@/shared/lib/motion'

export function useLookAtPointer(ref, { reachX = 420, reachY = 320 } = {}) {
  useEffect(() => {
    if (prefersReducedMotion() || !window.matchMedia?.('(hover: hover)').matches) return undefined
    let frame = 0
    function onMove(event) {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        const node = ref.current
        if (!node) return
        const box = node.getBoundingClientRect()
        const clamp = (value) => Math.max(-1, Math.min(1, value))
        node.style.setProperty('--look-x', clamp((event.clientX - (box.left + box.width / 2)) / reachX).toFixed(3))
        node.style.setProperty('--look-y', clamp((event.clientY - (box.top + box.height * 0.35)) / reachY).toFixed(3))
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.cancelAnimationFrame(frame)
    }
  }, [ref, reachX, reachY])
}
