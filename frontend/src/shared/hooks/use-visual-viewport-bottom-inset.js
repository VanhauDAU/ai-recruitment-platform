import { useEffect, useState } from 'react'

function isEditing() {
  const element = document.activeElement
  return Boolean(element && (element.isContentEditable || element.matches?.('input, textarea, select')))
}

function measureBottomInset() {
  if (typeof window === 'undefined' || !window.visualViewport) return 0

  const viewport = window.visualViewport
  const layoutHeight = Math.max(
    window.innerHeight || 0,
    document.documentElement?.clientHeight || 0,
  )
  const visualBottom = (viewport.offsetTop || 0) + viewport.height

  return Math.max(0, Math.round(layoutHeight - visualBottom))
}

export function useVisualViewportBottomInset() {
  const [bottomInset, setBottomInset] = useState(measureBottomInset)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return undefined

    let frameId = null
    const update = () => {
      frameId = null
      if (isEditing()) return
      const nextInset = measureBottomInset()
      setBottomInset((current) => (current === nextInset ? current : nextInset))
    }
    const scheduleUpdate = () => {
      if (frameId !== null) return
      frameId = window.requestAnimationFrame(update)
    }

    scheduleUpdate()
    viewport.addEventListener('resize', scheduleUpdate)
    viewport.addEventListener('scroll', scheduleUpdate)
    window.addEventListener('resize', scheduleUpdate)
    document.addEventListener('focusout', scheduleUpdate)

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId)
      viewport.removeEventListener('resize', scheduleUpdate)
      viewport.removeEventListener('scroll', scheduleUpdate)
      window.removeEventListener('resize', scheduleUpdate)
      document.removeEventListener('focusout', scheduleUpdate)
    }
  }, [])

  return bottomInset
}
