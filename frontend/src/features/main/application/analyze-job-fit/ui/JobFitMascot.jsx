import { useRef, useState } from 'react'
import { MascotBubble, ProcvMascot, useLookAtPointer } from '@/shared/ui/mascot'

const WAVE = { pose: 'wave', emotion: 'happy' }

// Mascot "sống" như trang chủ: thở, bay, nhìn theo chuột; rê chuột thì vẫy tay, bấm thì nhảy.
export default function JobFitMascot({ look, bubble, size, className = '', onPoke, onHoverChange }) {
  const rigRef = useRef(null)
  const [hovered, setHovered] = useState(false)
  const [hopping, setHopping] = useState(false)
  useLookAtPointer(rigRef)
  const shown = hovered && !bubble ? WAVE : look

  function hover(next) {
    setHovered(next)
    onHoverChange?.(next)
  }

  return (
    <div className={`jf-mascot ${className}`} aria-hidden="true">
      {bubble && <MascotBubble key={bubble} bubble={{ text: bubble }} className="jf-mascot__bubble" />}
      <button
        ref={rigRef}
        type="button"
        tabIndex={-1}
        className="jf-mascot__rig"
        data-hopping={hopping || undefined}
        onAnimationEnd={(event) => {
          if (event.animationName === 'jf-hop') setHopping(false)
        }}
        onClick={() => {
          setHopping(true)
          onPoke?.()
        }}
        onPointerEnter={() => hover(true)}
        onPointerLeave={() => hover(false)}
      >
        <ProcvMascot
          size={size}
          emotion={shown.emotion}
          pose={shown.pose}
          gaze={shown.gaze}
          talking={Boolean(bubble)}
          alive
          float
          blink
          shadow="floating"
        />
      </button>
    </div>
  )
}
