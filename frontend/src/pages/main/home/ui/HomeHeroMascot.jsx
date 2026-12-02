import { useEffect, useState } from 'react'
import { ProcvMascot } from '@/shared/ui/mascot'
import { prefersReducedMotion } from '@/shared/lib/motion'

const PHASES = [
  { emotion: 'happy', pose: 'wave' },
  { emotion: 'thinking', pose: 'neutral' },
  { emotion: 'success', pose: 'thumbsUp' },
]

export default function HomeHeroMascot() {
  const [phase, setPhase] = useState(0)

  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    const timer = window.setInterval(() => {
      setPhase((current) => (current + 1) % PHASES.length)
    }, 3800)
    return () => window.clearInterval(timer)
  }, [])

  const current = PHASES[phase]
  return (
    <div className="home-hero-mascot" aria-hidden="true">
      <ProcvMascot
        size={132}
        emotion={current.emotion}
        pose={current.pose}
        float
        blink
        shadow="floating"
      />
    </div>
  )
}
