import { ChevronRightIcon } from 'lucide-react'
import {
  EMPLOYER_VERIFICATION_STEP_CONFIGS,
  employerReadinessAction,
} from '@/entities/account/employer-profile'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { Alert, LinkButton, TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import Meter from './Meter'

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

/**
 * Khối xác thực duy nhất của bảng tin: tiến độ 5 bước, các bước còn thiếu và một hành động
 * chính. Ẩn khi đã đủ bước, xác thực còn hiệu lực và dữ liệu ứng viên đã mở.
 */
export default function VerificationPanel({ account = {}, blocker, hasPassword }) {
  const verification = account.verification || {}
  const lifecycleTitle = LIFECYCLE_TITLES[account.recruiter_verification_status]
  const missing = EMPLOYER_VERIFICATION_STEP_CONFIGS.filter((step) => !verification[step.key])
  if (!lifecycleTitle && !missing.length && !blocker) return null

  const total = EMPLOYER_VERIFICATION_STEP_CONFIGS.length
  const completed = total - missing.length
  const action = employerReadinessAction(blocker?.action || 'open_verification')

  return (
    <Panel
      title={m.employer_workspace_dash_journey_title()}
      description={blocker?.message || m.employer_workspace_dash_candidate_data_default()}
      actions={<LinkButton to={action.to} variant="primary" size="sm">{action.label}</LinkButton>}
    >
      {lifecycleTitle && (
        <Alert tone="danger" title={lifecycleTitle()} className="mb-3">
          {m.employer_account_lifecycle_locked()} {m.employer_account_lifecycle_resubmit()} {m.employer_account_lifecycle_note()}
        </Alert>
      )}
      <div className="flex items-center gap-3">
        <Meter value={(completed / total) * 100} label={m.employer_workspace_dash_journey_title()} />
        <span className="shrink-0 text-[13px] font-semibold tabular-nums text-fg-muted">
          {m.employer_workspace_dash_journey_progress({ completed, total })}
        </span>
      </div>
      {missing.length > 0 && (
        <ul aria-label={m.employer_workspace_dash_journey_steps()} className="mt-3 flex flex-wrap gap-2">
          {missing.map((step) => (
            <li key={step.key}>
              <TextLink
                quiet
                // Chưa có mật khẩu thì trang xác thực hướng dẫn đặt mật khẩu trước khi xác thực SĐT.
                to={step.key === 'phone_verified' && !hasPassword ? EMPLOYER_VERIFY_URL : step.to}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface pl-3 pr-2 text-[13px] font-medium hover:border-line-strong"
              >
                {STEP_LABELS[step.key]()}
                <ChevronRightIcon aria-hidden className="size-3.5 text-fg-faint" />
              </TextLink>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
