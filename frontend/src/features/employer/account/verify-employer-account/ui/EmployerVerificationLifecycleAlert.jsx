import { m } from '@/shared/config/i18n'
import { Alert } from '@/shared/ui/core'

const LIFECYCLE_COPY = {
  revoked: { title: m.employer_account_lifecycle_revoked_title, consequence: m.employer_account_lifecycle_locked },
  expired: { title: m.employer_account_lifecycle_expired_title, consequence: m.employer_account_lifecycle_locked },
}

/** Cảnh báo khi xác thực NTD bị thu hồi/hết hạn (kèm lý do); các trạng thái khác không hiện gì. */
export default function EmployerVerificationLifecycleAlert({ verificationCase, className = '' }) {
  const copy = LIFECYCLE_COPY[verificationCase?.status]
  if (!copy) return null
  const reason = verificationCase?.decision_reason?.trim()

  return (
    <div className={className}>
      <Alert tone="danger" title={copy.title()}>
        <p>{copy.consequence()} {m.employer_account_lifecycle_resubmit()}</p>
        {reason && <p><strong>{m.employer_account_lifecycle_reason()}</strong> {reason}</p>}
        <p>{m.employer_account_lifecycle_note()}</p>
      </Alert>
    </div>
  )
}
