import { Check, Info } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { prefersReducedMotion } from '@/shared/lib/motion'
import { loopSoundEffect } from '@/shared/lib/sound-player'
import { MascotBubble, ProcvMascot, useLookAtPointer } from '@/shared/ui/mascot'
import { SCAN_STEPS, useScanSteps } from './use-scan-steps'

const ROUTINE = [
  { pose: 'magnifier', emotion: 'thinking', gaze: 'down' },
  { pose: 'magnifier', emotion: 'thinking', bubble: m.candidate_job_fit_scan_bubble_read },
  { pose: 'magnifier', emotion: 'thinking', gaze: 'down' },
  { pose: 'thumbsUp', emotion: 'success', bubble: m.candidate_job_fit_scan_bubble_match },
]
const ROUTINE_MS = 2600
const POKE_MS = 2600
const CHIPS = [
  { key: 'skills', label: m.candidate_job_fit_scan_chip_skills, doneAt: 2 },
  { key: 'experience', label: m.candidate_job_fit_scan_chip_experience, doneAt: 3 },
  { key: 'education', label: m.candidate_job_fit_scan_chip_education, doneAt: 4 },
]

function ScanMascot({ done }) {
  const rigRef = useRef(null)
  const [beat, setBeat] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [poked, setPoked] = useState(false)
  const [hopping, setHopping] = useState(false)
  useLookAtPointer(rigRef)

  useEffect(() => {
    if (done || hovered || poked || prefersReducedMotion()) return undefined
    const timer = window.setInterval(() => setBeat((current) => current + 1), ROUTINE_MS)
    return () => window.clearInterval(timer)
  }, [done, hovered, poked])

  useEffect(() => {
    if (!poked) return undefined
    const timer = window.setTimeout(() => setPoked(false), POKE_MS)
    return () => window.clearTimeout(timer)
  }, [poked])

  let look = ROUTINE[beat % ROUTINE.length]
  if (done) look = { pose: 'thumbsUp', emotion: 'success', bubble: m.candidate_job_fit_scan_bubble_done }
  else if (poked) look = { pose: 'wave', emotion: 'happy', bubble: m.candidate_job_fit_scan_bubble_wait }
  else if (hovered) look = { pose: 'wave', emotion: 'happy' }
  const bubble = look.bubble?.()

  return (
    <div className="jf-scan__mascot">
      {bubble && <MascotBubble key={bubble} bubble={{ text: bubble }} className="jf-scan__bubble" />}
      <button
        ref={rigRef}
        type="button"
        tabIndex={-1}
        className="jf-scan__rig"
        data-hopping={hopping || undefined}
        onAnimationEnd={(event) => {
          if (event.animationName === 'jf-hop') setHopping(false)
        }}
        onClick={() => {
          setPoked(true)
          setHopping(true)
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <ProcvMascot
          size={156}
          emotion={look.emotion}
          pose={look.pose}
          gaze={look.gaze}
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

function ScanScene({ step }) {
  const done = step >= SCAN_STEPS.length
  return (
    <div className="jf-scan__stage">
      <div className="jf-scan__scene" aria-hidden="true">
        <ScanMascot done={done} />
        <div className="jf-scan__doc">
          <span className="jf-scan__doc-head"><i /><span><i /><i /></span></span>
          <i className="is-match" /><i /><i /><i className="jf-scan__doc-section" />
          <i className="is-match" /><i /><i className="is-partial" />
          {!done && <span className="jf-scan__beam" />}
        </div>
        <ul className="jf-scan__chips">
          {CHIPS.map((chip, index) => {
            const chipDone = step >= chip.doneAt
            const current = !chipDone && (index === 0 || step >= CHIPS[index - 1].doneAt)
            return (
              <li key={chip.key} className="jf-chip-pop" data-state={chipDone ? 'done' : current ? 'current' : 'pending'}>
                {chipDone ? <Check className="jf-chip-pop__icon" strokeWidth={4} /> : <span className="jf-spinner" />}
                {chip.label()}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

export default function JobFitScan({ status, onComplete }) {
  useEffect(() => loopSoundEffect('aiScan'), [])
  const step = useScanSteps(status, onComplete)
  const copy = SCAN_STEPS[Math.min(step, SCAN_STEPS.length - 1)]
  const done = step >= SCAN_STEPS.length

  return (
    <div className="jf-scan">
      <ScanScene step={step} />
      <div className="jf-scan__text" role="status" aria-live="polite">
        <p className="jf-scan__title">{done ? m.candidate_job_fit_scan_done_title() : copy.title()}</p>
        <p className="jf-scan__caption">{done ? m.candidate_job_fit_scan_done_caption() : copy.caption()}</p>
      </div>
      <ol className="jf-steps">
        {SCAN_STEPS.map((item, index) => {
          const state = index < step ? 'done' : index === step ? 'current' : 'pending'
          return (
            <li key={index} className="jf-step" data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="jf-step__bar" />
              <span className="jf-step__label">
                <span className="jf-step__icon">{state === 'done' ? <Check strokeWidth={3.5} /> : state === 'current' ? <span className="jf-spinner" /> : null}</span>
                {item.label()}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="jf-scan__note">
        <Info aria-hidden />
        {m.candidate_job_fit_scan_note()}
      </p>
    </div>
  )
}
