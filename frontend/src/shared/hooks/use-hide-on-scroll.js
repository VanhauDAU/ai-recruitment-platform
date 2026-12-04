import { useEffect, useState } from 'react'

export function useHideOnScroll(threshold = 96, { topOnly = false } = {}) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    let last = window.scrollY
    let ticking = false

    function evaluate() {
      const y = window.scrollY
      if (y < threshold) setVisible(true)
      else if (y > last + 6) setVisible(false)
      else if (!topOnly && y < last - 6) setVisible(true)
      last = y
      ticking = false
    }

    function onScroll() {
      if (!ticking) {
        ticking = true
        requestAnimationFrame(evaluate)
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [threshold, topOnly])

  return visible
}
