import { BanIcon, CheckIcon, CircleAlertIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { prefersReducedMotion } from '@/shared/lib/motion'
import { MascotBubble, ProcvMascot, useLookAtPointer } from '@/shared/ui/mascot'
import {
  getGenerationPhaseCopy,
  getGenerationStepIndex,
  isGenerationActive,
} from '../model/generation'

const POKE_DURATION_MS = 2400

const PHASE_BUBBLES = {
  queued: m.employer_job_ai_bubble_queued,
  preparing_context: m.employer_job_ai_bubble_preparing,
  generating: m.employer_job_ai_bubble_generating,
  validating: m.employer_job_ai_bubble_validating,
}

const STAGE_CHIPS = [
  { key: 'description', label: m.employer_job_ai_chip_description, activeAt: 1, doneAt: 2 },
  { key: 'requirements', label: m.employer_job_ai_chip_requirements, activeAt: 2, doneAt: 3 },
  { key: 'benefits', label: m.employer_job_ai_chip_benefits, activeAt: 3, doneAt: 4 },
]

const PHASE_STEPS = [
  { key: 'queued', label: m.employer_job_ai_step_queued },
  { key: 'preparing_context', label: m.employer_job_ai_step_preparing },
  { key: 'generating', label: m.employer_job_ai_step_generating },
  { key: 'validating', label: m.employer_job_ai_step_validating },
]

function StageMascot({ active, failed, phase }) {
  const rigRef = useRef(null)
  const [hovered, setHovered] = useState(false)
  const [poked, setPoked] = useState(false)
  const [hopping, setHopping] = useState(false)
  useLookAtPointer(rigRef)

  useEffect(() => {
    if (!poked) return undefined
    const timer = window.setTimeout(() => setPoked(false), POKE_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [poked])

  const emotion = failed ? 'error' : active ? (poked ? 'happy' : 'thinking') : 'neutral'
  const pose = failed ? 'checklist' : active ? (poked || hovered ? 'wave' : 'checklist') : 'neutral'
  const phaseBubble = PHASE_BUBBLES[phase] || m.employer_job_ai_bubble_generating
  const bubbleText = active
    ? (poked ? m.employer_job_ai_bubble_poke() : !hovered ? phaseBubble() : undefined)
    : undefined

  return (
    <div className="ajg-mascot">
      {bubbleText && <MascotBubble key={bubbleText} bubble={{ text: bubbleText }} className="ajg-mascot__bubble" />}
      <button
        ref={rigRef}
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        disabled={!active}
        className="ajg-mascot__rig"
        data-hopping={hopping || undefined}
        onAnimationEnd={(event) => {
          if (event.animationName === 'ajg-hop') setHopping(false)
        }}
        onClick={() => {
          if (!active) return
          if (!prefersReducedMotion()) setHopping(true)
          setPoked(true)
        }}
        onPointerEnter={() => active && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <ProcvMascot
          size={148}
          alive={active}
          blink
          emotion={emotion}
          float={active}
          pose={pose}
          shadow={active ? 'floating' : 'ground'}
          talking={active}
        />
      </button>
    </div>
  )
}

function DraftDocumentPreview({ active, stepIndex }) {
  return (
    <>
      <div className={cx('ajg-doc', active && 'ajg-doc--active')} aria-hidden="true">
        <div className="ajg-doc__head">
          <span className="ajg-doc__badge" />
          <span className="ajg-doc__titles">
            <i className="ajg-doc__line ajg-doc__line--strong" />
            <i className="ajg-doc__line ajg-doc__line--sub" />
          </span>
        </div>
        <div className="ajg-doc__pills">
          <span className="ajg-doc__pill" />
          <span className="ajg-doc__pill" />
        </div>
        <i className="ajg-doc__section" />
        <i className="ajg-doc__line ajg-doc__line--accent" style={{ width: '92%' }} />
        <i className="ajg-doc__line" style={{ width: '78%' }} />
        <i className="ajg-doc__section" />
        <i className="ajg-doc__line ajg-doc__line--accent ajg-doc__line--delay" style={{ width: '88%' }} />
        <i className="ajg-doc__line" style={{ width: '68%' }} />
        {active && <span className="ajg-doc__beam" />}
      </div>
      <ul className="ajg-chips" aria-hidden="true">
        {STAGE_CHIPS.map((chip) => {
          const state = !active
            ? 'stopped'
            : stepIndex >= chip.doneAt
              ? 'done'
              : stepIndex >= chip.activeAt
                ? 'current'
                : 'pending'
          return (
            <li key={chip.key} className="ajg-chip" data-state={state}>
              {state === 'done' ? (
                <span className="ajg-chip__check"><CheckIcon strokeWidth={3.5} /></span>
              ) : state === 'current' ? (
                <span className="ajg-spinner" />
              ) : (
                <span className="ajg-chip__dot" />
              )}
              {chip.label()}
            </li>
          )
        })}
      </ul>
    </>
  )
}

export default function AiGenerationStage({ generation, hasError = false }) {
  const failed = hasError || generation?.status === 'failed'
  const cancelled = !failed && generation?.status === 'cancelled'
  const active = !failed && !cancelled && isGenerationActive(generation)
  const stepIndex = getGenerationStepIndex(generation?.phase, generation?.status)
  const phaseLabel = getGenerationPhaseCopy(generation?.phase, generation?.status)
  const title = failed
    ? m.employer_job_ai_title_failed()
    : cancelled
      ? m.employer_job_ai_title_cancelled()
      : m.employer_job_ai_title_create()

  return (
    <>
      <div className="ajg-stage">
        <div className="ajg-scene">
          <StageMascot active={active} failed={failed} phase={generation?.phase} />
          <DraftDocumentPreview active={active} stepIndex={stepIndex} />
        </div>
      </div>

      <div className="ajg-copy" role="status" aria-live="polite">
        <h2 className="ajg-copy__title">{title}</h2>
        <p className="ajg-copy__caption">
          {active
            ? m.employer_job_ai_active_hint({ phase: phaseLabel })
            : failed
              ? m.employer_job_ai_failed_hint()
              : m.employer_job_ai_cancelled_hint()}
        </p>
      </div>

      <ol className="ajg-steps">
        {PHASE_STEPS.map((step, index) => {
          const state = index < stepIndex
            ? 'done'
            : index === stepIndex
              ? (active ? 'current' : 'stopped')
              : 'pending'
          return (
            <li
              key={step.key}
              className="ajg-step"
              data-state={state}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <span className="ajg-step__bar" />
              <span className="ajg-step__label">
                <span className="ajg-step__icon" aria-hidden="true">
                  {state === 'done'
                    ? <CheckIcon strokeWidth={3} />
                    : state === 'current'
                      ? <span className="ajg-spinner" />
                      : state === 'stopped'
                        ? (failed ? <CircleAlertIcon /> : <BanIcon />)
                        : null}
                </span>
                <span className="truncate">{step.label()}</span>
              </span>
            </li>
          )
        })}
      </ol>
    </>
  )
}
