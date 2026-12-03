import { resolveEmployerVerificationState, VerificationSteps } from '@/entities/account/employer-profile'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { Badge, Button, Progress } from '@/shared/ui/core'
import { getEmployerVerificationProgress } from '../model/verification-progress'
import EmployerVerificationLifecycleAlert from './EmployerVerificationLifecycleAlert'

function pendingApprovalBadge(status, statusLabel) {
  if (status === 'in_review') return { tone: 'info', label: m.employer_account_checklist_status_in_review() }
  if (status === 'changes_requested') return { tone: 'warning', label: m.employer_account_docs_status_changes_requested() }
  if (['rejected', 'revoked', 'expired'].includes(status)) return { tone: 'danger', label: statusLabel || m.employer_account_docs_status_rejected() }
  return { tone: 'warning', label: m.employer_account_checklist_status_pending_header() }
}

/** Năm bước chuẩn bị hồ sơ xác thực NTD với tiến độ và trạng thái chờ duyệt. */
export default function EmployerVerificationChecklist({ profile, onContinue }) {
  const { siteName } = useSiteSettings()
  const verificationCase = profile?.verification_case || {}
  const progress = getEmployerVerificationProgress(profile?.onboarding || {})
  const state = resolveEmployerVerificationState(profile, { siteName })
  const awaitingApproval = progress.completed === progress.total && !state.verificationApproved
  const badge = awaitingApproval ? pendingApprovalBadge(verificationCase.status, verificationCase.status_label) : null
  const steps = state.steps.map((step) => ({
    key: step.key,
    label: step.label,
    description: step.desc,
    actionLabel: step.actionText,
    to: step.flowTo,
    status: state.verificationApproved && step.done ? 'approved' : step.status,
  }))

  return (
    <div className="flex flex-col gap-5">
      <EmployerVerificationLifecycleAlert verificationCase={verificationCase} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-fg">{m.employer_account_checklist_title()}</h2>
          <p className="mt-1 text-sm text-fg-subtle">{m.employer_account_checklist_subtitle()}</p>
        </div>
        {badge
          ? <Badge tone={badge.tone} size="lg">{badge.label}</Badge>
          : <strong className="text-sm text-brand-strong">{m.employer_account_checklist_progress({ percent: progress.percent })}</strong>}
      </div>
      <Progress value={progress.percent} label={m.employer_account_checklist_title()} />
      <VerificationSteps steps={steps} />
      {onContinue && <Button variant="ghost" block onClick={onContinue}>{m.employer_account_checklist_later()}</Button>}
    </div>
  )
}
