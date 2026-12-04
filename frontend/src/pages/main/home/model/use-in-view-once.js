import { useEffect, useRef, useState } from 'react'

export function useInViewOnce(threshold = 0.25, rootMargin = '0px') {
  const ref = useRef(null)
  const [inView, setInView] = useState(() => !('IntersectionObserver' in window))

  useEffect(() => {
    const node = ref.current
    if (!node || inView) return undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) {
        setInView(true)
        observer.disconnect()
      }
    }, { threshold, rootMargin })
    observer.observe(node)
    return () => observer.disconnect()
  }, [inView, threshold, rootMargin])

  return [ref, inView]
}
