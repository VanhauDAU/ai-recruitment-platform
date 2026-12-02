import { LockIcon, PhoneIcon } from 'lucide-react'
import { useEffect } from 'react'
import { FormProvider } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { useAppForm } from '@/shared/lib/forms'
import { isVietnameseMobile } from '@/shared/lib/phone'
import { Alert, Button, Dialog, FormField, Input, PasswordInput, Spinner } from '@/shared/ui/core'

const ACTIVE_DISPATCH_STATES = new Set(['queued', 'dispatching', 'retry_pending'])

function ChallengeStatus({ challenge, error }) {
  if (error) return <Alert tone="danger" title={m.employer_account_phone_status_failed_title()}>{m.employer_account_phone_status_failed_desc()}</Alert>
  if (!challenge) return null
  if (ACTIVE_DISPATCH_STATES.has(challenge.status)) {
    return <Alert tone="info" icon={<Spinner size={16} />} title={m.employer_account_phone_sending_title()}>{m.employer_account_phone_sending_desc()}</Alert>
  }
  if (challenge.status === 'sent') return <Alert tone="success" title={m.employer_account_phone_sent_title()}>{m.employer_account_phone_sent_desc()}</Alert>
  if (challenge.status === 'verified') return <Alert tone="success" title={m.employer_account_phone_request_verified()} />
  return <Alert tone="danger" title={m.employer_account_phone_unusable_title()}>{m.employer_account_phone_unusable_desc()}</Alert>
}

// Nhập lại mật khẩu trước khi gửi SMS (chống dùng phiên bị lộ để đổi số).
function PasswordDialog({ open, phone, sending, onClose, onSubmit }) {
  const form = useAppForm({ defaultValues: { password: '' } })
  useEffect(() => {
    if (!open) form.reset()
  }, [form, open])

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!sending}
      title={m.employer_account_phone_password_title()}
      footer={(
        <>
          <Button onClick={onClose} disabled={sending}>{m.employer_account_docs_cancel()}</Button>
          <Button type="submit" form="phone-password-form" variant="primary" loading={sending}>{m.employer_account_phone_password_ok()}</Button>
        </>
      )}
    >
      <p className="mb-4 text-sm leading-6 text-fg-muted">
        {m.employer_account_phone_password_desc_before()}<strong>{phone}</strong>{m.employer_account_phone_password_desc_after()}
      </p>
      <FormProvider {...form}>
        <form id="phone-password-form" noValidate onSubmit={form.handleSubmit(({ password }) => onSubmit(password))}>
          <FormField name="password" label={m.employer_account_phone_password_label()} rules={{ required: m.employer_account_phone_password_required() }}>
            <PasswordInput prefix={<LockIcon aria-hidden />} placeholder={m.account_auth_password()} autoComplete="current-password" autoFocus />
          </FormField>
        </form>
      </FormProvider>
    </Dialog>
  )
}

/**
 * Nhập số → (mật khẩu) → gửi SMS → nhập mã. `flowMode="reverify"` khóa số đang dùng;
 * `onSend({ phone, password })`, `onVerify(code)` do trang xác thực xử lý.
 */
export default function EmployerPhoneChallengeForm({
  flowMode,
  initialPhone,
  challenge,
  challengeError,
  canVerify,
  passwordOpen,
  sendPending,
  verifyPending,
  onOpenPassword,
  onClosePassword,
  onSend,
  onVerify,
  onClearChallenge,
}) {
  const form = useAppForm({ defaultValues: { phone: initialPhone || '', code: '' } })
  const phone = (form.watch('phone') || '').trim()
  const otpSent = Boolean(challenge?.public_id)

  useEffect(() => {
    form.setValue('code', '')
  }, [form, challenge?.public_id])

  function submit(values) {
    if (otpSent && canVerify) onVerify(values.code)
    else if (!otpSent && isVietnameseMobile(values.phone)) onOpenPassword()
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-4" onSubmit={form.handleSubmit(submit)}>
        {!otpSent ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <FormField
              name="phone"
              label={m.employer_account_info_phone()}
              className="flex-1"
              rules={{
                required: m.employer_account_phone_required(),
                validate: (value) => isVietnameseMobile(value) || m.employer_account_phone_invalid(),
              }}
            >
              <Input size="lg" prefix={<PhoneIcon aria-hidden />} inputMode="tel" placeholder="0912 345 678" autoComplete="tel" disabled={flowMode === 'reverify'} />
            </FormField>
            <Button type="submit" variant="primary" size="lg" disabled={!isVietnameseMobile(phone)} className="sm:mt-6">
              {m.employer_account_phone_send_code()}
            </Button>
          </div>
        ) : (
          <>
            <ChallengeStatus challenge={challenge} error={challengeError} />
            <FormField
              name="code"
              label={m.employer_account_phone_code_label()}
              rules={{
                required: m.employer_account_phone_code_required(),
                pattern: { value: /^\d{6}$/, message: m.employer_account_phone_code_digits() },
              }}
            >
              <Input size="lg" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" disabled={!canVerify} />
            </FormField>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit" variant="primary" disabled={!canVerify} loading={verifyPending}>{m.employer_account_phone_confirm_code()}</Button>
              <Button onClick={onOpenPassword} loading={sendPending}>{m.employer_account_phone_resend()}</Button>
              {flowMode !== 'reverify' && <Button variant="ghost" onClick={onClearChallenge}>{m.employer_account_phone_change()}</Button>}
            </div>
          </>
        )}
      </form>
      <PasswordDialog
        open={passwordOpen}
        phone={phone}
        sending={sendPending}
        onClose={onClosePassword}
        onSubmit={(password) => onSend({ phone, password })}
      />
    </FormProvider>
  )
}
