import { useEffect, useMemo, useState } from 'react'

const TYPE_INTERVAL_MS = 36

export function useProgressiveReply({ active, progressive, reducedMotion, text }) {
  const characters = useMemo(() => Array.from(text || ''), [text])
  const typewriter = progressive && !reducedMotion
  const [visibleCount, setVisibleCount] = useState(() => (typewriter ? 0 : characters.length))
  const [source, setSource] = useState({ characters, typewriter })
  if (source.characters !== characters || source.typewriter !== typewriter) {
    setSource({ characters, typewriter })
    setVisibleCount(typewriter ? 0 : characters.length)
  } else if (!(typewriter && active) && visibleCount < characters.length) {
    setVisibleCount(characters.length)
  }

  useEffect(() => {
    if (!typewriter || !active || visibleCount >= characters.length) return undefined
    const timer = window.setInterval(() => {
      setVisibleCount((current) => Math.min(characters.length, current + 1))
    }, TYPE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [active, characters.length, typewriter, visibleCount])

  return {
    complete: visibleCount >= characters.length,
    text: characters.slice(0, visibleCount).join(''),
    typing: visibleCount < characters.length,
  }
}
