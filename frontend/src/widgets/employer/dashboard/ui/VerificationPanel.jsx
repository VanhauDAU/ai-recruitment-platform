import { ArrowUpRightIcon, ChevronLeftIcon, ChevronRightIcon, CircleCheckIcon, CircleIcon } from 'lucide-react'
import { useRef } from 'react'
import { Link } from 'react-router'
import {
  EMPLOYER_VERIFICATION_STEP_CONFIGS,
  employerReadinessAction,
} from '@/entities/account/employer-profile'
import { publicAsset } from '@/shared/config/assets'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { prefersReducedMotion } from '@/shared/lib/motion'
import { Alert, LinkButton } from '@/shared/ui/core'
import './verification-journey.css'

const STEP_LABELS = {
  phone_verified: m.employer_workspace_verification_step_phone,
  company_linked: m.employer_workspace_dash_step_company,
  business_doc_current: m.employer_workspace_dash_step_representative_docs,
  candidate_dpa_submitted: m.employer_workspace_dash_step_data_processing_doc,
  dpa_accepted: m.employer_workspace_dash_step_dpa,
}
// Xác thực đã cấp rồi mất hiệu lực: khóa dữ liệu ứng viên và đăng tin.
const LIFECYCLE_TITLES = {
  revoked: m.employer_account_lifecycle_revoked_title,
  expired: m.employer_account_lifecycle_expired_title,
}
const DECORATION = publicAsset('site/illustrations/employer-verification-chevron.webp')
const RING_RADIUS = 22
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

function ProgressRing({ percent, label }) {
  return (
    <div className="vj-ring" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <svg viewBox="0 0 52 52" aria-hidden="true">
        <circle className="vj-ring__track" cx="26" cy="26" r={RING_RADIUS} />
        <circle
          className="vj-ring__bar"
          cx="26"
          cy="26"
          r={RING_RADIUS}
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH * (1 - percent / 100)}
        />
      </svg>
      <span>{percent}%</span>
    </div>
  )
}

function StepCard({ step, active }) {
  const state = step.done ? 'done' : step.locked ? 'locked' : active ? 'active' : 'todo'
  const content = (
    <>
      <span className="vj-step__status">{step.done ? <CircleCheckIcon aria-hidden /> : <CircleIcon aria-hidden />}</span>
      <span className="vj-step__title">
        {step.label}
        {step.done && <span className="sr-only"> ({m.employer_workspace_dash_step_done()})</span>}
      </span>
      <span className="vj-step__go"><ArrowUpRightIcon aria-hidden /></span>
    </>
  )
  if (step.locked) {
    return <span className="vj-step" data-state={state} aria-disabled="true" title={m.employer_workspace_dash_step_locked()}>{content}</span>
  }
  return <Link to={step.to} className="vj-step" data-state={state} aria-current={active ? 'step' : undefined}>{content}</Link>
}

/**
 * Khối xác thực của bảng tin (theo kiểu thẻ bước cuộn ngang): vòng tiến độ, 5 bước xác thực
 * và bước đăng tin đầu tiên; bước đang cần làm được tô viền. Ẩn khi đã xong mọi bước, xác thực
 * còn hiệu lực và dữ liệu ứng viên đã mở.
 */
export default function VerificationPanel({ account = {}, blocker, hasPassword, canPostJob, jobActionTarget }) {
  const listRef = useRef(null)
  const verification = account.verification || {}
  const lifecycleTitle = LIFECYCLE_TITLES[account.recruiter_verification_status]
  const steps = [
    ...EMPLOYER_VERIFICATION_STEP_CONFIGS.map((step) => ({
      key: step.key,
      label: STEP_LABELS[step.key](),
      // Chưa có mật khẩu thì trang xác thực hướng dẫn đặt mật khẩu trước khi xác thực SĐT.
      to: step.key === 'phone_verified' && !hasPassword ? EMPLOYER_VERIFY_URL : step.to,
      done: Boolean(verification[step.key]),
    })),
    {
      key: 'first_job_posted',
      label: m.employer_workspace_dash_step_first_job(),
      to: jobActionTarget,
      done: Boolean(verification.first_job_posted),
      locked: !verification.first_job_posted && !canPostJob,
    },
  ]
  const completed = steps.filter((step) => step.done).length
  if (!lifecycleTitle && !blocker && completed === steps.length) return null

  const activeKey = steps.find((step) => !step.done && !step.locked)?.key
  const action = employerReadinessAction(blocker?.action || 'open_verification')
  const percent = Math.round((completed / steps.length) * 100)

  function scroll(direction) {
    const list = listRef.current
    const card = list?.querySelector('.vj-step')
    if (!list || !card) return
    list.scrollBy({ left: direction * (card.offsetWidth + 12), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }

  return (
    <section className="vj" aria-labelledby="vj-title">
      <img className="vj__decoration" src={DECORATION} alt="" aria-hidden="true" loading="lazy" />
      <div className="vj__header">
        <ProgressRing percent={percent} label={m.employer_workspace_dash_journey_title()} />
        <div className="vj__heading">
          <h2 id="vj-title" className="vj__title">
            {m.employer_workspace_dash_journey_title()}
            <span className="vj__count">{m.employer_workspace_dash_journey_progress({ completed, total: steps.length })}</span>
          </h2>
          <p className="vj__description">{blocker?.message || m.employer_workspace_dash_candidate_data_default()}</p>
        </div>
        <div className="vj__actions">
          <LinkButton to={action.to} size="sm">{action.label}</LinkButton>
          <button type="button" className="vj__arrow" onClick={() => scroll(-1)} aria-label={m.ui_arrow_previous()}>
            <ChevronLeftIcon aria-hidden />
          </button>
          <button type="button" className="vj__arrow" onClick={() => scroll(1)} aria-label={m.ui_arrow_next()}>
            <ChevronRightIcon aria-hidden />
          </button>
        </div>
      </div>
      {lifecycleTitle && (
        <Alert tone="danger" title={lifecycleTitle()} className="vj__alert">
          {m.employer_account_lifecycle_locked()} {m.employer_account_lifecycle_resubmit()} {m.employer_account_lifecycle_note()}
        </Alert>
      )}
      <ul ref={listRef} className="vj__steps" aria-label={m.employer_workspace_dash_journey_steps()}>
        {steps.map((step) => (
          <li key={step.key}><StepCard step={step} active={step.key === activeKey} /></li>
        ))}
      </ul>
    </section>
  )
}
