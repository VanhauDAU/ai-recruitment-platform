import { VERIFICATION_CHECK_LABELS } from '@/entities/company/admin-employer-verification'
import { m } from '@/shared/config/i18n'
import { formatElapsed } from '@/shared/lib/date-time'
import { Badge, Tooltip } from '@/shared/ui/core'
import { canReviewVerification, verificationWaitTone } from '../model/verification-query'

export function Caption({ className = 'text-fg-muted', children }) {
  return <div className={`text-xs ${className}`}>{children}</div>
}

export function Stack({ children }) {
  return <div className="grid min-w-0 justify-items-start gap-1">{children}</div>
}

export function WaitingTime({ row }) {
  if (!canReviewVerification(row) || !row.submitted_at) return null
  const tone = verificationWaitTone(row.submitted_at)
  const text = m.admin_verify_queue_waiting({ elapsed: formatElapsed(row.submitted_at) })
  return tone === 'muted' ? <Caption>{text}</Caption> : <Badge tone={tone}>{text}</Badge>
}

export function Readiness({ row }) {
  const missing = row.missing_steps || []
  return (
    <Stack>
      {missing.length === 0 ? (
        <Badge tone="success">{m.admin_verify_queue_ready_steps()}</Badge>
      ) : (
        <Tooltip content={missing.map((key) => VERIFICATION_CHECK_LABELS[key] || key).join(', ')}>
          <Badge tabIndex={0}>{m.admin_verify_queue_missing_steps({ count: missing.length })}</Badge>
        </Tooltip>
      )}
      <Caption className={row.phone_verified ? 'text-success' : 'text-warning'}>
        {row.phone_verified ? m.admin_verify_queue_phone_ok() : m.admin_verify_queue_phone_missing()}
      </Caption>
    </Stack>
  )
}
