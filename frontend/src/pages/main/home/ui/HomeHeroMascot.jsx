import { useEffect, useRef, useState } from 'react'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { prefersReducedMotion } from '@/shared/lib/motion'
import { ProcvMascot } from '@/shared/ui/mascot'

// Nhịp tự diễn khi không ai đụng tới; hết một vòng thì lặn qua ô tìm kiếm sang mép bên kia.
const ROUTINE = [
  { emotion: 'happy', pose: 'wave' },
  { emotion: 'neutral', pose: 'neutral' },
  { emotion: 'thinking', pose: 'neutral' },
  { emotion: 'success', pose: 'thumbsUp' },
]
const STEP_MS = 3800
const TRAVEL_MS = 2400 // khớp transition/keyframes .home-hero-mascot trong home-mascot.css
const TYPING_IDLE_MS = 900
const BUBBLE_MS = 3600
const TIPS = [
  m.candidate_home_mascot_tip_hello,
  m.candidate_home_mascot_tip_search,
  m.candidate_home_mascot_tip_chips,
  m.candidate_home_mascot_tip_cv,
]

/** Theo dõi gõ phím: true trong lúc gõ, tắt sau một nhịp dừng tay. */
function useTyping(keyword) {
  const [typing, setTyping] = useState(false)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return undefined
    }
    setTyping(true)
    const timer = window.setTimeout(() => setTyping(false), TYPING_IDLE_MS)
    return () => window.clearTimeout(timer)
  }, [keyword])
  return typing
}

/** Mắt và đầu nhìn theo con trỏ: ghi biến CSS thẳng lên phần tử, không render lại. */
function useLookAtPointer(ref) {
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
        node.style.setProperty('--look-x', clamp((event.clientX - (box.left + box.width / 2)) / 420).toFixed(3))
        node.style.setProperty('--look-y', clamp((event.clientY - (box.top + box.height * 0.35)) / 320).toFixed(3))
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.cancelAnimationFrame(frame)
    }
  }, [ref])
}

export default function HomeHeroMascot({ keyword = '', searchFocused = false }) {
  const { siteName } = useSiteSettings()
  const rigRef = useRef(null)
  const [step, setStep] = useState(0)
  const stepRef = useRef(0)
  const [travelling, setTravelling] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [tip, setTip] = useState(null)
  const [hopping, setHopping] = useState(false)
  const tipIndex = useRef(0)
  const typing = useTyping(keyword)
  const hasKeyword = keyword.trim() !== ''
  const busy = searchFocused || hovered || tip !== null
  useLookAtPointer(rigRef)

  // Đang được chú ý (ô tìm kiếm, rê chuột, đang nói) thì đứng yên tại chỗ, không đổi nhịp.
  useEffect(() => {
    if (busy || prefersReducedMotion()) return undefined
    const timer = window.setInterval(() => {
      stepRef.current += 1
      setStep(stepRef.current)
      if (stepRef.current % ROUTINE.length === 0) setTravelling(true)
    }, STEP_MS)
    return () => window.clearInterval(timer)
  }, [busy])

  useEffect(() => {
    if (!travelling) return undefined
    const timer = window.setTimeout(() => setTravelling(false), TRAVEL_MS)
    return () => window.clearTimeout(timer)
  }, [travelling])

  useEffect(() => {
    if (tip === null) return undefined
    const timer = window.setTimeout(() => setTip(null), BUBBLE_MS)
    return () => window.clearTimeout(timer)
  }, [tip])

  function handleClick() {
    if (travelling) return
    setTip(TIPS[tipIndex.current % TIPS.length]({ site: siteName }))
    tipIndex.current += 1
    setHopping(true)
  }

  // Mỗi vòng nhịp đổi mép một lần.
  const side = Math.floor(step / ROUTINE.length) % 2 ? 'right' : 'left'
  let look = ROUTINE[step % ROUTINE.length]
  let bubble = null
  if (tip !== null) {
    look = { emotion: 'happy', pose: 'wave', talking: true }
    bubble = tip
  } else if (searchFocused) {
    if (typing) look = { emotion: 'thinking', pose: 'neutral', gaze: 'down' }
    else if (hasKeyword) {
      look = { emotion: 'success', pose: 'thumbsUp', talking: true }
      bubble = m.candidate_home_mascot_ready()
    } else {
      look = { emotion: 'happy', pose: 'neutral', gaze: 'down', talking: true }
      bubble = m.candidate_home_mascot_ask()
    }
  } else if (travelling) look = { emotion: 'happy', pose: 'neutral' }
  else if (hovered) look = { emotion: 'happy', pose: 'wave' }

  return (
    <div
      className="home-hero-mascot"
      data-side={side}
      data-travelling={travelling || undefined}
      aria-hidden="true"
    >
      {/* Trang trí cho chuột: không vào thứ tự Tab, trình đọc màn hình bỏ qua cả khối. */}
      <button
        ref={rigRef}
        type="button"
        tabIndex={-1}
        className="home-hero-mascot__rig"
        data-hopping={hopping || undefined}
        onAnimationEnd={(event) => {
          if (event.animationName === 'homeMascotHop') setHopping(false)
        }}
        onClick={handleClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <ProcvMascot
          size={112}
          emotion={look.emotion}
          pose={look.pose}
          gaze={look.gaze}
          talking={look.talking}
          float
          blink
          shadow="floating"
        />
      </button>
      {bubble && (
        <span key={bubble} className="home-hero-mascot__bubble">
          {bubble}
        </span>
      )}
    </div>
  )
}
