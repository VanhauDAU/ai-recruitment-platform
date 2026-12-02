import {
  ArrowRightIcon,
  Building2Icon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleIcon,
  ClockIcon,
  FileCheckIcon,
  FileLockIcon,
  PhoneIcon,
  ShieldCheckIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { Badge, IconButton } from '@/shared/ui/core'
import './verification-steps.css'

const STEP_ICONS = {
  phone_verified: PhoneIcon,
  company_linked: Building2Icon,
  business_doc_current: FileCheckIcon,
  business_doc_approved: FileCheckIcon,
  candidate_dpa_submitted: FileLockIcon,
  dpa_accepted: ShieldCheckIcon,
}

// Trạng thái bước từ `resolveEmployerVerificationState`/`resolveEmployerAccountLevelSteps`.
const STATUS = {
  done: { tone: 'success', complete: true },
  approved: { tone: 'success', complete: true },
  pending_review: { tone: 'warning', badge: () => m.employer_profile_step_pending_review() },
  pending_join: { tone: 'warning', badge: () => m.employer_profile_step_pending_join() },
  needs_action: { tone: 'danger', badge: () => m.employer_profile_step_needs_action() },
  needs_reaccept: { tone: 'danger', badge: () => m.employer_profile_step_needs_reaccept() },
  todo: { tone: 'neutral' },
}

function StatusIcon({ step, meta }) {
  if (meta.complete) return <CircleCheckIcon aria-hidden />
  if (meta.tone === 'warning') return <ClockIcon aria-hidden />
  if (meta.tone === 'danger') return <CircleAlertIcon aria-hidden />
  const Icon = STEP_ICONS[step.key] || CircleIcon
  return <Icon aria-hidden />
}

function StepAction({ step, onStepClick }) {
  const label = step.actionLabel || step.label
  if (onStepClick) {
    return (
      <IconButton label={label} onClick={() => onStepClick(step)}>
        <ArrowRightIcon aria-hidden />
      </IconButton>
    )
  }
  return (
    <Link to={step.to} aria-label={label} title={label} className="ds-btn ds-btn--ghost ds-btn--icon">
      <ArrowRightIcon aria-hidden />
    </Link>
  )
}

/**
 * Các bước xác thực NTD. `variant="list"`: mỗi bước một hàng (biểu tượng, tên, mô tả, trạng
 * thái, nút đi tới bước); `variant="compact"`: danh sách liên kết gọn cho thẻ/popover.
 * `steps`: `[{ key, label, description?, to, status, actionLabel? }]`; `onStepClick(step)`
 * thay điều hướng mặc định của nút (vd. hỏi mật khẩu trước khi xác thực số điện thoại).
 */
export default function VerificationSteps({ steps = [], variant = 'list', onStepClick, className = '' }) {
  if (variant === 'compact') {
    return (
      <ul className={`vsteps vsteps--compact ${className}`}>
        {steps.map((step) => {
          const meta = STATUS[step.status] || STATUS.todo
          return (
            <li key={step.key}>
              <Link to={step.to} className="vsteps__link" data-tone={meta.tone}>
                {meta.complete ? <CircleCheckIcon aria-hidden /> : <CircleIcon aria-hidden />}
                <span className="vsteps__label">{step.label}</span>
                <ArrowRightIcon aria-hidden className="vsteps__arrow" />
              </Link>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <ol className={`vsteps ${className}`}>
      {steps.map((step) => {
        const meta = STATUS[step.status] || STATUS.todo
        return (
          <li key={step.key} className="vsteps__item" data-tone={meta.tone}>
            <span className="vsteps__icon"><StatusIcon step={step} meta={meta} /></span>
            <div className="vsteps__text">
              <h3 className="vsteps__title">{step.label}</h3>
              {step.description && <p className="vsteps__description">{step.description}</p>}
            </div>
            <div className="vsteps__end">
              {meta.badge && <Badge tone={meta.tone}>{meta.badge()}</Badge>}
              {meta.complete
                ? <span className="vsteps__done">{m.employer_profile_step_done()}</span>
                : <StepAction step={step} onStepClick={onStepClick} />}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
