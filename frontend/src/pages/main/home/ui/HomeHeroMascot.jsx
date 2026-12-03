import { useEffect, useRef, useState } from 'react'
import { useSession } from '@/entities/account/session'
import { useSiteSettings } from '@/entities/system/site-settings'
import { getHistory } from '@/features/main/job/search-jobs'
import { m } from '@/shared/config/i18n'
import { prefersReducedMotion } from '@/shared/lib/motion'
import {
  greetingFor,
  hasGreetedThisSession,
  markGreetedThisSession,
  MascotBubble,
  ProcvMascot,
  useLookAtPointer,
} from '@/shared/ui/mascot'
import { pickNudge } from '../lib/mascot-messages'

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
const ACTION_BUBBLE_MS = 7000
const INTRO_DELAY_MS = 700
const GREETING_MS = 3200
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

/**
 * Màn mở đầu một lần mỗi phiên: chờ phiên đăng nhập tải xong → chào theo tên và giờ →
 * lời mời bấm được (nudge) → hết. Trả giai đoạn hiện tại, câu chào và hàm bỏ qua.
 */
function useIntro({ loading, fullName, paused }) {
  const [intro, setIntro] = useState(() => ({ stage: hasGreetedThisSession() ? 'done' : 'pending', greeting: '' }))
  const { stage } = intro

  useEffect(() => {
    if (stage !== 'pending' || loading) return undefined
    const timer = window.setTimeout(() => {
      markGreetedThisSession()
      setIntro({ stage: 'greeting', greeting: greetingFor(new Date(), fullName) })
    }, INTRO_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [stage, loading, fullName])

  useEffect(() => {
    if (paused || (stage !== 'greeting' && stage !== 'nudge')) return undefined
    const next = stage === 'greeting' ? 'nudge' : 'done'
    const timer = window.setTimeout(
      () => setIntro((current) => ({ ...current, stage: next })),
      stage === 'greeting' ? GREETING_MS : ACTION_BUBBLE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [stage, paused])

  const skip = () => setIntro((current) => (current.stage === 'done' ? current : { ...current, stage: 'done' }))
  return { stage, greeting: intro.greeting, skip }
}

export default function HomeHeroMascot({ keyword = '', searchFocused = false, summary = null, onResumeSearch }) {
  const { siteName } = useSiteSettings()
  const { loading, user, isAuthenticated } = useSession()
  const rigRef = useRef(null)
  const [step, setStep] = useState(0)
  const stepRef = useRef(0)
  const [travelling, setTravelling] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [bubbleHovered, setBubbleHovered] = useState(false)
  const [tip, setTip] = useState(null)
  const [hopping, setHopping] = useState(false)
  const [lastSearch] = useState(() => getHistory()[0] ?? null)
  const tipIndex = useRef(0)
  const typing = useTyping(keyword)
  const hasKeyword = keyword.trim() !== ''
  const picked = pickNudge({ summary, lastSearch, isAuthenticated })
  // Lời mời "tìm tiếp" chạy lại tìm kiếm ở trang chủ; các lời mời khác là đường dẫn.
  const nudge = picked?.search
    ? { text: picked.text, onClick: () => onResumeSearch?.(picked.search.q, picked.search.by) }
    : picked
  const intro = useIntro({ loading, fullName: user?.full_name, paused: bubbleHovered })
  const introBubble =
    intro.stage === 'greeting' ? { text: intro.greeting } : intro.stage === 'nudge' ? nudge : null
  const busy = searchFocused || hovered || bubbleHovered || tip !== null || introBubble !== null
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
    if (tip === null || bubbleHovered) return undefined
    const timer = window.setTimeout(() => setTip(null), tip.href || tip.onClick ? ACTION_BUBBLE_MS : BUBBLE_MS)
    return () => window.clearTimeout(timer)
  }, [tip, bubbleHovered])

  function handleClick() {
    if (travelling) return
    intro.skip()
    const tips = [...(nudge ? [nudge] : []), ...TIPS.map((tipText) => ({ text: tipText({ site: siteName }) }))]
    setTip(tips[tipIndex.current % tips.length])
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
      bubble = { text: m.candidate_home_mascot_ready() }
    } else {
      look = { emotion: 'happy', pose: 'neutral', gaze: 'down', talking: true }
      bubble = { text: m.candidate_home_mascot_ask() }
    }
  } else if (introBubble) {
    look = intro.stage === 'greeting'
      ? { emotion: 'happy', pose: 'wave', talking: true }
      : { emotion: 'success', pose: 'thumbsUp', talking: true }
    bubble = introBubble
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
          alive
          float
          blink
          shadow="floating"
        />
      </button>
      {bubble && (
        <MascotBubble
          key={bubble.text}
          bubble={bubble}
          tail={side === 'right' ? 'right' : 'left'}
          className="home-hero-mascot__bubble"
          onHover={setBubbleHovered}
        />
      )}
    </div>
  )
}
