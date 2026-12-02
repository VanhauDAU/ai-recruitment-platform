import { CircleCheckIcon, CircleXIcon, ShieldCheckIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router'
import { PasswordRequirements, validatePassword } from '@/entities/account/account'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath, EMPLOYER_LOGIN_URL, MAIN_LOGIN_URL } from '@/shared/config/portals'
import { useAppForm } from '@/shared/lib/forms'
import { Alert, Button, FormField, LinkButton, PasswordInput, Spinner } from '@/shared/ui/core'
import { confirmPasswordReset, validatePasswordResetToken } from '../api/auth.api'
import AuthLogo from './AuthLogo'
import AuthResult from './AuthResult'
import './auth.css'

const LOGIN_URL_BY_ROLE = {
  employer: EMPLOYER_LOGIN_URL,
  admin: adminPath('/dang-nhap'),
}
const loginUrlFor = (role) => LOGIN_URL_BY_ROLE[role] || MAIN_LOGIN_URL

/** Form đặt lại mật khẩu dùng chung; chỉ route quản trị truyền `portal` để khóa đúng cổng. */
export default function PasswordResetForm({
  portal,
  requestPath = '/quen-mat-khau',
  invalidActionLabel = m.account_reset_resend_link(),
}) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token')
  const isAdminReset = portal === 'admin'
  const [checking, setChecking] = useState(Boolean(token))
  const [account, setAccount] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(null)
  const form = useAppForm({ defaultValues: { password: '', confirm: '' } })
  const password = form.watch('password')

  // Đổi mật khẩu thì kiểm tra lại ô nhập lại (nếu đã gõ) để lỗi "không khớp" không bị cũ.
  useEffect(() => {
    if (form.getValues('confirm')) form.trigger('confirm')
  }, [form, password])

  useEffect(() => {
    if (!token) return
    validatePasswordResetToken(token, { portal })
      .then(setAccount)
      .catch(() => setAccount(null))
      .finally(() => setChecking(false))
  }, [portal, token])

  async function submit(values) {
    setError('')
    setLoading(true)
    try {
      const res = await confirmPasswordReset({ token, password: values.password, portal })
      setDone(loginUrlFor(res.role))
    } catch (err) {
      setError(err.response?.data?.password?.[0] || getApiErrorMessage(err, m.account_reset_failed()))
    } finally {
      setLoading(false)
    }
  }

  if (checking) {
    return <div className="flex w-full justify-center py-10"><Spinner size={28} /></div>
  }

  if (done) {
    return (
      <AuthResult
        icon={<CircleCheckIcon />}
        title={m.account_reset_done_title()}
        actions={(
          <Button variant="primary" size="lg" block onClick={() => (done.startsWith('http') ? window.location.assign(done) : navigate(done))}>
            {m.account_reset_login_now()}
          </Button>
        )}
      >
        {isAdminReset ? m.account_reset_done_admin() : m.account_reset_done_default()}
      </AuthResult>
    )
  }

  if (!token || !account) {
    return (
      <AuthResult
        icon={<CircleXIcon />}
        tone="danger"
        title={m.account_reset_invalid_title()}
        actions={<LinkButton to={requestPath} variant="primary" size="lg" block>{invalidActionLabel}</LinkButton>}
      >
        {m.account_reset_invalid_desc()}
      </AuthResult>
    )
  }

  return (
    <div className="w-full">
      <header className="auth-head">
        {isAdminReset
          ? <span className="auth-result__icon" aria-hidden><ShieldCheckIcon /></span>
          : <AuthLogo />}
        <h2 className="auth-head__title">{isAdminReset ? m.account_reset_title_admin() : m.account_reset_title()}</h2>
        <p className="auth-head__subtitle">
          {m.account_reset_for_account()}<strong>{account.email}</strong>
        </p>
      </header>

      {error && <div className="mb-4"><Alert tone="danger" title={error} onClose={() => setError('')} /></div>}

      <FormProvider {...form}>
        <form noValidate className="auth-form" onSubmit={form.handleSubmit(submit)}>
          <FormField
            name="password"
            label={m.account_password_new()}
            rules={{ required: m.account_auth_password_required(), validate: validatePassword() }}
          >
            <PasswordInput size="lg" autoComplete="new-password" autoFocus placeholder={m.account_password_new_required()} />
          </FormField>
          <PasswordRequirements password={password} />
          <FormField
            name="confirm"
            label={m.account_auth_confirm_password()}
            rules={{
              required: m.account_auth_confirm_password_required(),
              validate: (value, values) => value === values.password || m.account_password_mismatch(),
            }}
          >
            <PasswordInput size="lg" autoComplete="new-password" placeholder={m.account_password_confirm()} />
          </FormField>
          <Button type="submit" variant="primary" size="lg" block loading={loading}>
            {loading ? m.account_reset_submitting() : m.account_reset_submit()}
          </Button>
        </form>
      </FormProvider>
    </div>
  )
}
