import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useSession } from '@/entities/account/session'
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
import { markTipShown, pageTipFor, tipShownThisSession } from '../lib/page-tips'
import './feedback-mascot.css'

// Nhịp tự diễn nhẹ ở góc màn hình (không vẫy tay để khỏi gây chú ý khi đang đọc).
const ROUTINE = [
  { emotion: 'neutral', pose: 'neutral' },
  { emotion: 'happy', pose: 'neutral' },
  { emotion: 'thinking', pose: 'neutral' },
  { emotion: 'happy', pose: 'neutral' },
]
const STEP_MS = 6000
const ARRIVE_DELAY_MS = 1500
const GREETING_MS = 3200
const TIP_MS = 6000
const ACTION_MS = 7000
const BOTTOM_GAP_PX = 160

/** Đã cuộn gần hết trang (trang đủ dài để cuộn). */
function nearPageBottom() {
  const { scrollHeight } = document.documentElement
  return scrollHeight > window.innerHeight * 1.5 && window.innerHeight + window.scrollY >= scrollHeight - BOTTOM_GAP_PX
}

/**
 * Robot đứng trên nút "Góp ý & báo lỗi" ở mọi trang ứng viên (trừ trang chủ đã có robot
 * hero). Nhìn theo chuột, chạm vào thì nảy và nói gợi ý, chào theo tên một lần mỗi phiên
 * (dùng chung cờ với robot hero), tự nói một gợi ý theo loại trang đang đứng, cuộn hết
 * trang thì mời góp ý. Nhìn xuống nút khi người dùng rê chuột lên nút.
 */
export default function FeedbackMascot({ bottom, launcherHovered = false, onOpenFeedback }) {
  const { pathname } = useLocation()
  const { loading, user } = useSession()
  const rigRef = useRef(null)
  // Lời nói gắn với trang: đổi trang thì hàng của trang cũ tự bỏ, không cần xóa trong effect.
  const [say, setSay] = useState({ path: pathname, items: [] })
  const [step, setStep] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [bubbleHovered, setBubbleHovered] = useState(false)
  const [hopping, setHopping] = useState(false)
  const tipIndex = useRef(0)
  const queue = say.path === pathname ? say.items : []
  const current = queue[0] ?? null
  const setQueue = useCallback(
    (update) => setSay((prev) => {
      const items = prev.path === pathname ? prev.items : []
      return { path: pathname, items: typeof update === 'function' ? update(items) : update }
    }),
    [pathname],
  )
  const busy = current !== null || hovered || launcherHovered
  useLookAtPointer(rigRef, { reachX: 520, reachY: 420 })

  const feedbackBubble = useCallback(
    (text) => ({ text, onClick: onOpenFeedback, ms: ACTION_MS }),
    [onOpenFeedback],
  )

  // Vào trang mới: bỏ lời của trang cũ; chờ một nhịp rồi chào (lần đầu trong phiên) và
  // nói gợi ý của loại trang này nếu phiên này chưa nói.
  useEffect(() => {
    if (loading) return undefined
    const timer = window.setTimeout(() => {
      const next = []
      if (!hasGreetedThisSession()) {
        markGreetedThisSession()
        next.push({ text: greetingFor(new Date(), user?.full_name), ms: GREETING_MS, greeting: true })
      }
      const tip = pageTipFor(pathname)
      if (tip && !tipShownThisSession(tip.kind)) {
        markTipShown(tip.kind)
        next.push(tip.feedback ? feedbackBubble(tip.text) : { text: tip.text, ms: TIP_MS })
      }
      if (next.length) setQueue(next)
    }, ARRIVE_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [pathname, loading, user?.full_name, feedbackBubble, setQueue])

  // Cuộn hết trang: mời góp ý một lần cho mỗi trang.
  useEffect(() => {
    let asked = false
    let frame = 0
    function onScroll() {
      if (asked || frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        if (asked || !nearPageBottom()) return
        asked = true
        setQueue((items) => (items.length ? items : [feedbackBubble(m.candidate_feedback_mascot_bottom())]))
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.cancelAnimationFrame(frame)
    }
  }, [feedbackBubble, setQueue])

  useEffect(() => {
    if (!current || bubbleHovered) return undefined
    const timer = window.setTimeout(() => setQueue((items) => items.slice(1)), current.ms)
    return () => window.clearTimeout(timer)
  }, [current, bubbleHovered, setQueue])

  useEffect(() => {
    if (busy || prefersReducedMotion()) return undefined
    const timer = window.setInterval(() => setStep((value) => value + 1), STEP_MS)
    return () => window.clearInterval(timer)
  }, [busy])

  function handleClick() {
    const tip = pageTipFor(pathname)
    const tips = [
      ...(tip ? [tip.feedback ? feedbackBubble(tip.text) : { text: tip.text, ms: TIP_MS }] : []),
      feedbackBubble(m.candidate_feedback_mascot_tip_feedback()),
      { text: m.candidate_feedback_mascot_tip_here(), ms: TIP_MS },
    ]
    setQueue([tips[tipIndex.current % tips.length]])
    tipIndex.current += 1
    setHopping(true)
  }

  let look = ROUTINE[step % ROUTINE.length]
  if (current) {
    look = current.greeting
      ? { emotion: 'happy', pose: 'wave', talking: true }
      : { emotion: 'happy', pose: current.onClick ? 'thumbsUp' : 'neutral', talking: true }
  } else if (launcherHovered) look = { emotion: 'happy', pose: 'neutral', gaze: 'down' }
  else if (hovered) look = { emotion: 'happy', pose: 'wave' }

  return (
    <div className="feedback-mascot" style={{ bottom }} aria-hidden="true">
      {/* Trang trí cho chuột: không vào thứ tự Tab, trình đọc màn hình bỏ qua cả khối. */}
      <button
        ref={rigRef}
        type="button"
        tabIndex={-1}
        className="feedback-mascot__rig"
        data-hopping={hopping || undefined}
        onAnimationEnd={(event) => {
          if (event.animationName === 'feedbackMascotHop') setHopping(false)
        }}
        onClick={handleClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <ProcvMascot
          size={64}
          emotion={look.emotion}
          pose={look.pose}
          gaze={look.gaze}
          talking={look.talking}
          alive
          blink
        />
      </button>
      {current && (
        <MascotBubble
          key={current.text}
          bubble={current}
          tail="right"
          className="feedback-mascot__bubble"
          onHover={setBubbleHovered}
        />
      )}
    </div>
  )
}
