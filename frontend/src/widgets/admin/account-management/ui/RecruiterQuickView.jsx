import { UserIcon } from 'lucide-react'
import {
  AccountActivityTimeline,
  formatAdminDate,
  NextActionLabel,
  recruiterActionHref,
  recruiterNextAction,
} from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { formatElapsed } from '@/shared/lib/date-time'
import { Avatar, DescriptionList, LinkButton, TextLink } from '@/shared/ui/core'
import { AccountStatusBadge } from './AccountBadges'

const ACTION_TONES = {
  critical: 'border-l-danger bg-danger-soft',
  warning: 'border-l-warning bg-warning-soft',
  info: 'border-l-info bg-subtle',
}

/** Thẻ xử lý nhanh NTD: việc cần làm trước, rồi các dữ kiện để quyết định. */
export default function RecruiterQuickView({ account, originState }) {
  const context = account.context || {}
  const verification = context.verification || {}
  const action = recruiterNextAction(account)
  const waiting = ['pending', 'in_review'].includes(verification.status) && verification.submitted_at
  const verified = (value) => (value ? m.admin_recruiter_verified() : m.admin_recruiter_unverified())

  return (
    <div className="grid gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar size="xl" src={account.avatar_url || undefined} name={account.full_name} icon={<UserIcon />} />
        <div className="grid min-w-0 flex-1">
          <strong className="truncate text-base">{account.full_name || m.admin_recruiter_no_name()}</strong>
          <span className="truncate text-sm text-fg-muted">{account.email}</span>
          <span className="truncate text-sm text-fg-muted">{account.phone || m.admin_recruiter_no_phone()}</span>
        </div>
        <AccountStatusBadge status={account.status} />
      </div>

      {action && action.tone !== 'none' && (
        <div role="status" className={cx('flex flex-wrap items-center justify-between gap-2 rounded-lg border border-l-[3px] border-line px-3 py-2.5', ACTION_TONES[action.tone] ?? 'bg-subtle')}>
          <NextActionLabel action={action} />
          {action.cta && (
            <LinkButton size="sm" variant="primary" state={originState} to={recruiterActionHref(account.public_id, action.cta)}>
              {action.cta.label}
            </LinkButton>
          )}
        </div>
      )}

      <DescriptionList
        columns={2}
        items={[
          {
            key: 'company',
            label: m.admin_recruiter_company(),
            value: context.company
              ? `${context.company.name}${context.company.tax_code ? ` · ${m.admin_recruiter_tax_code({ code: context.company.tax_code })}` : ''}`
              : m.admin_recruiter_not_linked(),
          },
          {
            key: 'role',
            label: m.admin_recruiter_role(),
            value: [context.company_role_label, context.position_title].filter(Boolean).join(' · ') || m.admin_recruiter_not_declared(),
          },
          {
            key: 'verification',
            label: m.admin_recruiter_verification(),
            value: `${verification.status_label || m.admin_recruiter_not_submitted()}${waiting ? ` · ${m.admin_recruiter_waiting({ elapsed: formatElapsed(verification.submitted_at) })}` : ''}`,
          },
          {
            key: 'missing',
            label: m.admin_recruiter_missing_steps(),
            value: verification.status === 'approved' ? m.admin_recruiter_none() : String(verification.missing_step_count ?? 10),
          },
          { key: 'email', label: 'Email', value: verified(account.email_verified) },
          { key: 'phone', label: m.admin_recruiter_phone(), value: verified(context.phone_verified) },
          { key: 'sessions', label: m.admin_recruiter_open_sessions(), value: String(account.active_session_count ?? 0) },
          { key: 'activity', label: m.admin_recruiter_last_activity(), value: formatAdminDate(account.last_activity_at || account.last_login) },
          { key: 'joined', label: m.admin_recruiter_joined(), value: formatAdminDate(account.date_joined) },
        ]}
      />

      <section className="grid gap-2 border-t border-line pt-3" aria-label={m.admin_recruiter_recent_activity()}>
        <div className="flex items-center justify-between">
          <h3 className="m-0 text-sm font-semibold">{m.admin_recruiter_recent_activity()}</h3>
          <TextLink className="text-sm" to={recruiterActionHref(account.public_id, { tab: 'activity' })} state={originState}>
            {m.admin_recruiter_view_all()}
          </TextLink>
        </div>
        <AccountActivityTimeline compact publicId={account.public_id} />
      </section>
    </div>
  )
}
