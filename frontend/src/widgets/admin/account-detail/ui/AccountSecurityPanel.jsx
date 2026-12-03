import { BanIcon, KeyRoundIcon, LockIcon, TriangleAlertIcon } from 'lucide-react'
import { useState } from 'react'
import { ACCOUNT_STATUS_LABELS, resendAdminAccountVerification } from '@/entities/account/admin-account'
import { useAccountSecurityOperations } from '@/features/admin/account/manage-admin-account-security'
import { ChangeAccountEmailButton, IdentityRecoveryGuide } from '@/features/admin/account/recover-account-identity'
import { SendAccountPasswordResetButton } from '@/features/admin/account/send-account-password-reset'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { message } from '@/shared/lib/toast'
import { Button, StatusDot } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { STATUS_TONES } from '../model/presentation'
import AccountSessions from './AccountSessions'

/** Một tình huống: tên, một câu giải thích, nút cần bấm và (tuỳ chọn) một lối phụ ở chân thẻ. */
function CaseCard({ icon, title, description, actions, footer, tone = 'default' }) {
  return (
    <article className="flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4 transition-colors hover:border-line-strong">
      <span
        aria-hidden
        className={cx(
          'inline-flex size-9 items-center justify-center rounded-lg [&>svg]:size-4',
          tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-subtle text-fg-muted',
        )}
      >
        {icon}
      </span>
      <h3 className="mb-0 mt-3 text-[15px] font-semibold text-fg">{title}</h3>
      <p className="mb-3.5 mt-1 flex-1 text-[13px] leading-normal text-fg-muted">{description}</p>
      <div className="flex flex-wrap gap-2">{actions}</div>
      {footer && (
        <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-dashed border-line pt-2.5 text-xs text-fg-muted">{footer}</div>
      )}
    </article>
  )
}

// Thẻ thứ ba đổi theo trạng thái: đang hoạt động thì xử lý vi phạm, đang khóa thì mở lại, bị cấm thì khôi phục.
function statusCase(available, start) {
  const ban = available.ban && (
    <Button danger aria-label={m.admin_security_action_ban_label()} onClick={start.ban}>{m.admin_security_action_ban()}</Button>
  )
  if (available.suspend) {
    return {
      icon: <TriangleAlertIcon />,
      tone: 'danger',
      title: m.admin_security_case_violation_title(),
      description: m.admin_security_case_violation_desc(),
      actions: (
        <>
          <Button danger aria-label={m.admin_security_action_suspend_label()} onClick={start.suspend}>{m.admin_security_action_suspend()}</Button>
          {ban}
        </>
      ),
    }
  }
  if (available.reactivate) {
    return {
      icon: <LockIcon />,
      title: m.admin_security_case_suspended_title(),
      description: available.reactivateBlocked ? m.admin_security_case_suspended_review_desc() : m.admin_security_case_suspended_desc(),
      actions: (
        <>
          {available.resourceHold && <Button variant="primary" onClick={start.resourceHold}>{m.admin_security_action_review()}</Button>}
          <Button variant={available.resourceHold ? 'secondary' : 'primary'} disabled={available.reactivateBlocked} onClick={start.reactivate}>
            {m.admin_security_action_reactivate()}
          </Button>
          {ban}
        </>
      ),
    }
  }
  if (available.unban) {
    return {
      icon: <BanIcon />,
      tone: 'danger',
      title: m.admin_security_case_banned_title(),
      description: m.admin_security_case_banned_desc(),
      actions: <Button variant="primary" onClick={start.unban}>{m.admin_security_action_unban()}</Button>,
    }
  }
  return null
}

function StatusBar({ account, onVerify, verifying }) {
  const sessionCount = account.active_session_count || 0
  return (
    <Panel>
      <ul className="m-0 flex list-none flex-wrap items-center gap-x-6 gap-y-2 p-0 text-sm font-medium" aria-label={m.admin_security_status_title()}>
        <li><StatusDot tone={STATUS_TONES[account.status]}>{ACCOUNT_STATUS_LABELS[account.status] || account.status}</StatusDot></li>
        <li className="inline-flex items-center gap-1">
          <StatusDot tone={account.email_verified ? 'success' : 'warning'}>
            {account.email_verified ? m.admin_security_email_verified() : m.admin_security_email_unverified()}
          </StatusDot>
          {!account.email_verified && (
            <Button variant="link" size="sm" aria-label={m.admin_security_verify_action_label()} loading={verifying} onClick={onVerify}>
              {m.admin_security_verify_action()}
            </Button>
          )}
        </li>
        <li>
          <StatusDot tone={account.has_usable_password ? 'success' : 'neutral'}>
            {account.has_usable_password ? m.admin_security_password_set() : m.admin_security_password_none()}
          </StatusDot>
        </li>
        <li><StatusDot tone={sessionCount ? 'success' : 'neutral'}>{m.admin_security_sessions_open({ count: sessionCount })}</StatusDot></li>
      </ul>
    </Panel>
  )
}

/**
 * Tab "Bảo mật": một dòng tình trạng, rồi các thẻ xử lý theo tình huống (mỗi thẻ đúng nút cần bấm).
 * Tiến trình khôi phục chỉ hiện khi đang khôi phục; danh sách phiên thu gọn, chỉ tải khi mở.
 */
export default function AccountSecurityPanel({ account, isSuperuser }) {
  const publicId = account.public_id
  const [recoveryProgress, setRecoveryProgress] = useState({ emailCompleted: false, passwordResetSent: false })
  const [verifying, setVerifying] = useState(false)
  // Chi tiết tài khoản admin chỉ superuser mở được (backend), nên mọi tài khoản ở đây đều được đổi trạng thái.
  const { available, start, dialog } = useAccountSecurityOperations({
    account,
    allowBan: isSuperuser,
    allowResourceRelease: isSuperuser,
  })

  const recoveryStarted = recoveryProgress.emailCompleted || (
    account.email_verified === false && account.has_usable_password === false
  )
  const sendVerification = async () => {
    setVerifying(true)
    try {
      await resendAdminAccountVerification(publicId)
      message.success(m.admin_security_verification_scheduled())
    } catch (error) {
      message.error(getApiErrorMessage(error))
    } finally {
      setVerifying(false)
    }
  }
  const resetProps = {
    account,
    disabled: account.status !== 'active',
    disabledReason: m.admin_security_reopen_before_reset(),
  }
  const status = statusCase(available, start)

  return (
    <div className="grid gap-4">
      <StatusBar account={account} onVerify={sendVerification} verifying={verifying} />
      <IdentityRecoveryGuide
        account={account}
        emailCompleted={recoveryProgress.emailCompleted}
        passwordResetSent={recoveryProgress.passwordResetSent}
        passwordResetAction={recoveryStarted ? (
          <SendAccountPasswordResetButton
            {...resetProps}
            variant="primary"
            onSuccess={() => setRecoveryProgress((current) => ({ ...current, passwordResetSent: true }))}
          />
        ) : null}
      />
      <section aria-labelledby="acc-sec-cases" className="grid gap-2.5">
        <h2 id="acc-sec-cases" className="m-0 text-[13px] font-semibold text-fg-muted">{m.admin_security_cases_title()}</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3">
          {!recoveryStarted && (
            <CaseCard
              icon={<KeyRoundIcon />}
              title={m.admin_security_case_access_title()}
              description={m.admin_security_case_access_desc()}
              actions={<SendAccountPasswordResetButton {...resetProps} label={m.admin_security_case_access_action()} />}
              footer={(
                <>
                  {m.admin_security_case_access_lost_email()}
                  <ChangeAccountEmailButton
                    account={account}
                    variant="link"
                    disabled={account.status === 'pending'}
                    disabledReason={m.admin_security_pending_invitation()}
                    onSuccess={() => setRecoveryProgress({ emailCompleted: true, passwordResetSent: false })}
                  />
                </>
              )}
            />
          )}
          <CaseCard
            icon={<BanIcon />}
            title={m.admin_security_case_compromised_title()}
            description={m.admin_security_case_compromised_desc()}
            actions={<Button onClick={start.sessions}>{m.admin_security_case_compromised_action()}</Button>}
          />
          {status && <CaseCard {...status} />}
        </div>
      </section>
      <AccountSessions publicId={publicId} count={account.active_session_count || 0} />
      {dialog}
    </div>
  )
}
