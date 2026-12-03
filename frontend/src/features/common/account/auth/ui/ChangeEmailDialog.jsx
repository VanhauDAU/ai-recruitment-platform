import { MailIcon } from 'lucide-react'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { useSession } from '@/entities/account/session'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { Alert, Button, Dialog, FormField, Input, PasswordInput } from '@/shared/ui/core'
import { changeEmail } from '../api/auth.api'
import { EMAIL_PATTERN } from '../model/email'

/** Đổi email chưa xác thực rồi gửi lại liên kết; tài khoản có mật khẩu phải nhập để xác nhận. */
export default function ChangeEmailDialog({ open, onClose, onChanged }) {
  const { user } = useSession()
  const hasPassword = Boolean(user?.has_usable_password)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const form = useAppForm({ defaultValues: { email: '', current_password: '' } })

  function close() {
    form.reset()
    setError('')
    onClose()
  }

  async function submit(values) {
    setLoading(true)
    setError('')
    try {
      await changeEmail(values.email, values.current_password)
      await onChanged()
      close()
    } catch (err) {
      if (!applyServerErrors(form, err, { fields: ['email', 'current_password'] }).length) {
        setError(err.response?.data?.detail || m.account_verify_change_failed())
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      dismissible={!loading}
      className="ds-native"
      title={m.account_verify_change_title()}
      description={m.account_verify_change_desc()}
      footer={(
        <>
          <Button onClick={close} disabled={loading}>{m.common_action_cancel()}</Button>
          <Button type="submit" form="change-email-form" variant="primary" loading={loading}>{m.account_verify_change_submit()}</Button>
        </>
      )}
    >
      {error && <div className="mb-4"><Alert tone="danger" title={error} /></div>}
      <FormProvider {...form}>
        <form id="change-email-form" noValidate className="auth-form" onSubmit={form.handleSubmit(submit)}>
          <FormField
            name="email"
            label={m.account_verify_new_email()}
            rules={{
              required: m.account_auth_email_required(),
              pattern: { value: EMAIL_PATTERN, message: m.account_auth_email_invalid() },
            }}
          >
            <Input type="email" autoComplete="email" prefix={<MailIcon aria-hidden />} placeholder={m.account_auth_email_placeholder()} />
          </FormField>
          {hasPassword && (
            <FormField name="current_password" label={m.account_password_current()} rules={{ required: m.account_verify_password_required() }}>
              <PasswordInput autoComplete="current-password" placeholder={m.account_verify_password_placeholder()} />
            </FormField>
          )}
        </form>
      </FormProvider>
    </Dialog>
  )
}
