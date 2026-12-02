import { ArrowLeftIcon, MailCheckIcon, MailIcon } from 'lucide-react'
import { useState } from 'react'
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3'
import { FormProvider } from 'react-hook-form'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useAppForm } from '@/shared/lib/forms'
import { Alert, Button, FormField, Input, LinkButton } from '@/shared/ui/core'
import { requestPasswordReset } from '../api/auth.api'
import { EMAIL_PATTERN } from '../model/email'
import AuthLogo from './AuthLogo'
import AuthResult from './AuthResult'
import './auth.css'

/**
 * Bước 1 của quên mật khẩu: nhập email để backend gửi liên kết. Backend trả cùng một
 * thông điệp dù email có tồn tại hay không nên màn này luôn hiện "đã gửi".
 */
export default function PasswordResetRequestForm({ loginPath = '/dang-nhap' }) {
  const { executeRecaptcha } = useGoogleReCaptcha()
  const [sentTo, setSentTo] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const form = useAppForm({ defaultValues: { email: '' } })
  const backToLogin = (
    <LinkButton to={loginPath} variant="ghost" icon={<ArrowLeftIcon aria-hidden />}>
      {m.account_forgot_back_login()}
    </LinkButton>
  )

  async function submit({ email }) {
    if (!executeRecaptcha) {
      setError(m.account_auth_captcha_not_ready())
      return
    }
    setError('')
    setLoading(true)
    try {
      const captchaToken = await executeRecaptcha('password_reset')
      await requestPasswordReset({ email, captcha_token: captchaToken })
      setSentTo(email)
    } catch (err) {
      setError(err.response?.status === 429
        ? m.account_auth_rate_limited()
        : getApiErrorMessage(err, m.account_forgot_send_failed()))
    } finally {
      setLoading(false)
    }
  }

  if (sentTo) {
    return (
      <AuthResult
        icon={<MailCheckIcon />}
        title={m.account_forgot_sent_title()}
        actions={(
          <>
            <Button onClick={() => setSentTo('')}>{m.account_forgot_try_other()}</Button>
            {backToLogin}
          </>
        )}
      >
        <p>{m.account_forgot_sent_desc({ email: sentTo })}</p>
        <p className="mt-2">{m.account_forgot_sent_spam()}</p>
      </AuthResult>
    )
  }

  return (
    <div className="w-full">
      <header className="auth-head">
        <AuthLogo />
        <h2 className="auth-head__title">{m.account_auth_forgot_password()}</h2>
        <p className="auth-head__subtitle">{m.account_forgot_subtitle()}</p>
      </header>

      {error && <div className="mb-4"><Alert tone="danger" title={error} onClose={() => setError('')} /></div>}

      <FormProvider {...form}>
        <form noValidate className="auth-form" onSubmit={form.handleSubmit(submit)}>
          <FormField
            name="email"
            label={m.account_auth_email()}
            rules={{
              required: m.account_auth_email_required(),
              pattern: { value: EMAIL_PATTERN, message: m.account_auth_email_invalid() },
            }}
          >
            <Input
              size="lg"
              type="email"
              autoComplete="email"
              autoFocus
              prefix={<MailIcon aria-hidden />}
              placeholder={m.account_auth_email_placeholder()}
            />
          </FormField>
          <Button type="submit" variant="primary" size="lg" block loading={loading}>
            {loading ? m.account_forgot_submitting() : m.account_forgot_submit()}
          </Button>
        </form>
      </FormProvider>
      <div className="mt-4 flex justify-center">{backToLogin}</div>
    </div>
  )
}
