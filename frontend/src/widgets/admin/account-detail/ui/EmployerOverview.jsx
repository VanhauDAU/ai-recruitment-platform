import { AccountActivityTimeline } from '@/entities/account/admin-account'
import { recruiterVerificationMeta } from '@/entities/company/admin-company'
import { VerifyEmployerPhoneButton } from '@/features/admin/account/verify-employer-phone'
import { m } from '@/shared/config/i18n'
import { formatDateTime, formatElapsed } from '@/shared/lib/date-time'
import { Badge, Button, DescriptionList, StatusDot } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

function Checked({ ok }) {
  return <StatusDot tone={ok ? 'success' : 'warning'}>{ok ? m.admin_recruiter_verified() : m.admin_recruiter_unverified()}</StatusDot>
}

function VerificationFact({ verification }) {
  const waiting = ['pending', 'in_review'].includes(verification.status) && verification.submitted_at
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge tone={recruiterVerificationMeta(verification.status).tone}>
        {verification.status_label || m.admin_recruiter_not_submitted()}
      </Badge>
      {waiting && (
        <span className="text-xs text-fg-muted">
          {m.admin_recruiter_waiting({ elapsed: formatElapsed(verification.submitted_at) })}
        </span>
      )}
    </span>
  )
}

/** "Tổng quan" của nhà tuyển dụng: hồ sơ ở cột chính, việc cần đối chiếu và hoạt động gần đây ở cột bên. */
export default function EmployerOverview({ account, profilePanel, onOpenTab }) {
  const context = account.context || {}
  const facts = [
    { key: 'company', label: m.admin_recruiter_company(), value: context.company?.name || m.admin_recruiter_not_linked() },
    { key: 'role', label: m.admin_recruiter_role(), value: context.company_role_label || m.admin_recruiter_role_none() },
    { key: 'verification', label: m.admin_recruiter_verification(), value: <VerificationFact verification={context.verification || {}} /> },
    { key: 'email', label: 'Email', value: <Checked ok={account.email_verified} /> },
    {
      key: 'phone',
      label: m.admin_recruiter_phone(),
      value: (
        <span className="inline-flex flex-wrap items-center gap-2">
          <Checked ok={context.phone_verified} />
          {!context.phone_verified && <VerifyEmployerPhoneButton account={account} />}
        </span>
      ),
    },
    {
      key: 'last_login',
      label: m.admin_recruiter_last_login(),
      value: formatDateTime(account.last_login, { fallback: m.admin_recruiter_never_signed_in() }),
    },
    { key: 'joined', label: m.admin_recruiter_joined(), value: formatDateTime(account.date_joined) },
  ]

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] xl:grid-rows-[auto_1fr]">
      <Panel title={m.admin_recruiter_summary()} className="xl:col-start-2 xl:row-start-1">
        <section aria-label={m.admin_recruiter_summary_label()}>
          <DescriptionList layout="inline" items={facts} />
        </section>
      </Panel>
      <div className="min-w-0 xl:col-start-1 xl:row-span-2 xl:row-start-1">{profilePanel}</div>
      <Panel
        title={m.admin_recruiter_recent_activity()}
        className="xl:col-start-2 xl:row-start-2"
        actions={(
          <Button size="sm" variant="link" onClick={() => onOpenTab('activity')}>
            {m.admin_recruiter_view_all_activity()}
          </Button>
        )}
      >
        <AccountActivityTimeline compact publicId={account.public_id} />
      </Panel>
    </div>
  )
}
