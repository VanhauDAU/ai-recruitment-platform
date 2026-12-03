import { PhoneIcon } from 'lucide-react'
import { useEffect } from 'react'
import { FormProvider } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { useAppForm } from '@/shared/lib/forms'
import { isVietnameseMobile } from '@/shared/lib/phone'
import { Alert, Button, FormField, Input, Spinner } from '@/shared/ui/core'

const ACTIVE_DISPATCH_STATES = new Set(['queued', 'dispatching', 'retry_pending'])

// Yêu cầu chờ quản trị viên gọi xác nhận rồi duyệt qua Telegram (ADR-0040).
function ReviewStatus({ challenge, error }) {
  if (error) return <Alert tone="danger" title={m.employer_account_phone_status_failed_title()}>{m.employer_account_phone_status_failed_desc()}</Alert>
  if (['queued', 'sent'].includes(challenge.status)) {
    return <Alert tone="info" icon={<Spinner size={16} />} title={m.employer_account_phone_review_pending_title()}>{m.employer_account_phone_review_pending_desc()}</Alert>
  }
  if (challenge.status === 'verified') return <Alert tone="success" title={m.employer_account_phone_request_verified()} />
  if (challenge.status === 'rejected') return <Alert tone="danger" title={m.employer_account_phone_review_rejected_title()}>{m.employer_account_phone_review_rejected_desc()}</Alert>
  return <Alert tone="danger" title={m.employer_account_phone_review_failed_title()}>{m.employer_account_phone_review_failed_desc()}</Alert>
}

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

/**
 * Nhập số → gửi SMS → nhập mã; `mode="admin_review"`: nhập số → gửi yêu cầu → chờ quản trị viên
 * duyệt. `flowMode="reverify"` khóa số đang dùng; `onSend(phone)`, `onVerify(code)` do trang xử lý.
 */
export default function EmployerPhoneChallengeForm({
  mode = 'sms',
  flowMode,
  initialPhone,
  challenge,
  challengeError,
  canVerify,
  sendPending,
  verifyPending,
  onSend,
  onVerify,
  onClearChallenge,
}) {
  const form = useAppForm({ defaultValues: { phone: initialPhone || '', code: '' } })
  const phone = (form.watch('phone') || '').trim()
  const otpSent = Boolean(challenge?.public_id)
  const review = mode === 'admin_review' || challenge?.channel === 'admin_review'

  useEffect(() => {
    form.setValue('code', '')
  }, [form, challenge?.public_id])

  function submit(values) {
    if (otpSent && canVerify) onVerify(values.code)
    else if (!otpSent && isVietnameseMobile(values.phone)) onSend(values.phone.trim())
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
            <Button type="submit" variant="primary" size="lg" disabled={!isVietnameseMobile(phone)} loading={sendPending} className="sm:mt-6">
              {review ? m.employer_account_phone_review_request() : m.employer_account_phone_send_code()}
            </Button>
          </div>
        ) : review ? (
          <>
            <ReviewStatus challenge={challenge} error={challengeError} />
            <div className="flex flex-col gap-2 sm:flex-row">
              {challenge.can_retry && <Button onClick={() => onSend(phone)} loading={sendPending}>{m.employer_account_phone_review_resend()}</Button>}
              {flowMode !== 'reverify' && <Button variant="ghost" onClick={onClearChallenge}>{m.employer_account_phone_change()}</Button>}
            </div>
          </>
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
              <Button onClick={() => onSend(phone)} loading={sendPending}>{m.employer_account_phone_resend()}</Button>
              {flowMode !== 'reverify' && <Button variant="ghost" onClick={onClearChallenge}>{m.employer_account_phone_change()}</Button>}
            </div>
          </>
        )}
      </form>
    </FormProvider>
  )
}
