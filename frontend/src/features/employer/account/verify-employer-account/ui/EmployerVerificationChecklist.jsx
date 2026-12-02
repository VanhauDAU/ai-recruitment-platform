import { useState } from 'react'
import { useNavigate } from 'react-router'
import { resolveEmployerVerificationState, VerificationSteps, withVerificationFlowParam } from '@/entities/account/employer-profile'
import { useSession } from '@/entities/account/session'
import { DEFAULT_SITE_SETTINGS, SupportContact, settingText, useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_PASSWORD_SETTINGS_URL, EMPLOYER_PHONE_VERIFY_URL } from '@/shared/config/portals'
import { Badge, Button, Dialog, LinkButton, Progress, TextLink } from '@/shared/ui/core'
import { getPasswordSetupFromPhoneUrl } from '../model/phone-verification-navigation'
import { getEmployerVerificationProgress } from '../model/verification-progress'
import EmployerVerificationLifecycleAlert from './EmployerVerificationLifecycleAlert'

const PHONE_WITH_FLOW_URL = withVerificationFlowParam(EMPLOYER_PHONE_VERIFY_URL)

function pendingApprovalBadge(status, statusLabel) {
  if (status === 'in_review') return { tone: 'info', label: m.employer_account_checklist_status_in_review() }
  if (status === 'changes_requested') return { tone: 'warning', label: m.employer_account_docs_status_changes_requested() }
  if (['rejected', 'revoked', 'expired'].includes(status)) return { tone: 'danger', label: statusLabel || m.employer_account_docs_status_rejected() }
  return { tone: 'warning', label: m.employer_account_checklist_status_pending_header() }
}

// Tài khoản đăng ký bằng Google chưa có mật khẩu: phải đặt mật khẩu trước khi xác thực số điện thoại.
function PasswordFirstDialog({ open, onClose }) {
  const { settings } = useSiteSettings()
  const supportEmail = settingText(settings.support_email, DEFAULT_SITE_SETTINGS.support_email)
  return (
    <Dialog open={open} onClose={onClose} title={m.employer_account_checklist_prompt_title()}>
      <div className="flex flex-col gap-4 text-sm leading-6 text-fg-muted">
        <p>{m.employer_account_checklist_prompt_1()}</p>
        <p>{m.employer_account_checklist_prompt_2()}</p>
        <LinkButton to={getPasswordSetupFromPhoneUrl(EMPLOYER_PASSWORD_SETTINGS_URL, PHONE_WITH_FLOW_URL)} variant="primary" block>
          {m.employer_account_checklist_prompt_button()}
        </LinkButton>
        <div className="rounded-lg bg-subtle p-4 text-xs leading-5">
          <p>{m.employer_account_checklist_support_intro()}</p>
          <p>{m.employer_account_checklist_support_hotline()} <SupportContact icon={false} className="font-semibold text-brand-strong" /></p>
          <p>Email: <TextLink href={`mailto:${supportEmail}`} className="font-semibold">{supportEmail}</TextLink></p>
        </div>
      </div>
    </Dialog>
  )
}

/** Năm bước chuẩn bị hồ sơ xác thực NTD với tiến độ và trạng thái chờ duyệt. */
export default function EmployerVerificationChecklist({ profile, onContinue }) {
  const { user } = useSession()
  const { siteName } = useSiteSettings()
  const navigate = useNavigate()
  const [passwordPromptOpen, setPasswordPromptOpen] = useState(false)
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

  function openStep(step) {
    if (step.key === 'phone_verified' && !user?.has_usable_password) {
      setPasswordPromptOpen(true)
      return
    }
    navigate(step.to)
  }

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
      <VerificationSteps steps={steps} onStepClick={openStep} />
      {onContinue && <Button variant="ghost" block onClick={onContinue}>{m.employer_account_checklist_later()}</Button>}
      <PasswordFirstDialog open={passwordPromptOpen} onClose={() => setPasswordPromptOpen(false)} />
    </div>
  )
}
