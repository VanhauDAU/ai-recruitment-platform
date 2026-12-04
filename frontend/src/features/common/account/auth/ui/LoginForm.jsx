import { EyeIcon, EyeOffIcon, LockIcon, MailIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3'
import { FormProvider } from 'react-hook-form'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useSession } from '@/entities/account/session'
import { getApiErrorMessage, getOAuthErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { MAIN_FORGOT_PASSWORD_URL } from '@/shared/config/portals'
import { useAppForm } from '@/shared/lib/forms'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { toast } from '@/shared/lib/toast'
import { Alert, Button, FormField, Input, TextLink } from '@/shared/ui/core'
import { login } from '../api/auth.api'
import { EMAIL_PATTERN } from '../model/email'
import { getAuthDestination } from '../model/password-login-destination'
import { getReturnUrl } from '@/shared/lib/return-url'
import AuthMascot from './AuthMascot'
import './auth.css'

/**
 * Form đăng nhập dùng chung 3 cổng (main / tuyendung / admin).
 * - `portal`: gửi kèm payload để backend chặn sai role trước khi phát token.
 * - `expectedRoles`: kiểm tra lại phía client — sai role thì đăng xuất và báo lỗi.
 * - `forgotPasswordLink`: null để ẩn (cổng admin); `passwordHelp` thay thế khi ẩn.
 * - `onSuccess`: nhúng trong popup thì gọi callback thay vì điều hướng.
 * - `onMfaRequired`: cổng admin nhận challenge TOTP (`mfa_token`) thay vì phiên.
 */
export default function LoginForm({
  portal,
  expectedRoles,
  onSuccess,
  onMfaRequired,
  forgotPasswordLink = MAIN_FORGOT_PASSWORD_URL,
  passwordHelp = null,
  withMascot = false,
  destinationResolver = (user, returnUrl) => getAuthDestination({ user, returnUrl }),
}) {
  const { logout, refreshSession } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const { executeRecaptcha } = useGoogleReCaptcha()
  const [searchParams] = useSearchParams()
  // Lỗi từ luồng social login (OAuthCallback quay về kèm ?oauth_error=).
  const [error, setError] = useState(() => getOAuthErrorMessage(searchParams.get('oauth_error')))
  const [warning, setWarning] = useState(() => location.state?.authWarning || '')
  const [loading, setLoading] = useState(false)
  const [activeMascotField, setActiveMascotField] = useState(null)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [validationFailed, setValidationFailed] = useState(false)
  const submitLockedRef = useRef(false)
  // Không tự focus ô lỗi: linh vật cần giữ trạng thái "chưa hợp lệ" sau khi bấm gửi.
  const form = useAppForm({ defaultValues: { email: '', password: '' }, shouldFocusError: false })
  const [emailValue, passwordValue] = form.watch(['email', 'password'])
  const returnUrl = getReturnUrl(searchParams)
  const credentialsReady = EMAIL_PATTERN.test(emailValue.trim()) && passwordValue.length > 0
  // Cổng NTD/admin chạy subdomain riêng -> link tuyệt đối, không đi qua router.
  const forgotLinkProps = forgotPasswordLink?.startsWith('http') ? { href: forgotPasswordLink } : { to: forgotPasswordLink }
  const VisibilityIcon = passwordVisible ? EyeOffIcon : EyeIcon
  const notice = error || warning

  const clearPassword = () => form.resetField('password')
  const focusMascotField = (field) => {
    setValidationFailed(false)
    setActiveMascotField(field)
  }
  const mascotBlur = (field) => () => {
    field.onBlur()
    setActiveMascotField(null)
  }

  useEffect(() => {
    if (!searchParams.has('oauth_error')) return
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('oauth_error')
    navigate({ search: nextParams.toString() ? `?${nextParams.toString()}` : '' }, { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(values) {
    // State chưa kịp render giữa hai lần bấm/Enter liên tiếp: ref khóa đồng bộ để chỉ gửi một request.
    if (submitLockedRef.current) return
    if (!executeRecaptcha) {
      clearPassword()
      setError(m.account_auth_captcha_not_ready())
      return
    }
    submitLockedRef.current = true
    setValidationFailed(false)
    setActiveMascotField(null)
    setError('')
    setLoading(true)
    try {
      const captchaToken = await executeRecaptcha('login')
      const result = await login({ ...values, captcha_token: captchaToken, portal })
      if (result?.mfa_required && onMfaRequired) {
        onMfaRequired(result)
        return
      }
      const user = await refreshSession()
      if (expectedRoles && !expectedRoles.includes(user.role)) {
        clearPassword()
        logout()
        setError(m.account_auth_wrong_portal())
        return
      }
      toast.success(m.account_auth_login_success(), toastSoundOptions('done'))
      if (onSuccess) onSuccess(user)
      else navigate(destinationResolver(user, returnUrl), { replace: true })
    } catch (err) {
      clearPassword()
      setError(err.response?.status === 429
        ? m.account_auth_rate_limited()
        : getApiErrorMessage(err, m.account_auth_invalid_credentials()))
    } finally {
      submitLockedRef.current = false
      setLoading(false)
    }
  }

  function rejectInvalid() {
    clearPassword()
    setActiveMascotField(null)
    setValidationFailed(true)
  }

  return (
    <>
      {notice && (
        <div className="mb-4">
          <Alert tone={error ? 'danger' : 'warning'} title={notice} onClose={() => (error ? setError('') : setWarning(''))} />
        </div>
      )}

      {withMascot && (
        <AuthMascot
          activeField={activeMascotField}
          error={Boolean(error)}
          invalid={validationFailed}
          loading={loading}
          passwordVisible={passwordVisible}
          success={credentialsReady}
        />
      )}

      <FormProvider {...form}>
        {/* Bọc handleSubmit lúc gửi: `submit` đọc ref khóa gửi trùng, không đưa vào hàm chạy lúc render. */}
        <form noValidate className="auth-form" onSubmit={(event) => form.handleSubmit(submit, rejectInvalid)(event)}>
          <FormField
            name="email"
            label={m.account_auth_email()}
            rules={{
              required: m.account_auth_email_required(),
              pattern: { value: EMAIL_PATTERN, message: m.account_auth_email_invalid() },
            }}
          >
            {({ fieldState: _fieldState, ...field }) => (
              <Input
                {...field}
                size="lg"
                type="email"
                disabled={loading}
                autoComplete="email"
                prefix={<MailIcon aria-hidden />}
                placeholder={m.account_auth_email_placeholder()}
                onFocus={() => focusMascotField('email')}
                onBlur={mascotBlur(field)}
              />
            )}
          </FormField>

          <FormField name="password" label={m.account_auth_password()} rules={{ required: m.account_auth_password_required() }}>
            {({ fieldState: _fieldState, ...field }) => (
              <Input
                {...field}
                size="lg"
                type={passwordVisible ? 'text' : 'password'}
                disabled={loading}
                autoComplete="current-password"
                prefix={<LockIcon aria-hidden />}
                placeholder={m.account_auth_password_placeholder()}
                onFocus={() => focusMascotField('password')}
                onBlur={mascotBlur(field)}
                suffix={(
                  // Ô mật khẩu tự dựng (thay PasswordInput) vì linh vật cần biết lúc đang hiện mật khẩu.
                  <button
                    type="button"
                    className="ds-control__clear"
                    aria-label={passwordVisible ? m.ui_hide_password() : m.ui_show_password()}
                    aria-pressed={passwordVisible}
                    onClick={() => {
                      setPasswordVisible((visible) => !visible)
                      focusMascotField('password')
                    }}
                  >
                    <VisibilityIcon aria-hidden />
                  </button>
                )}
              />
            )}
          </FormField>
          {(forgotPasswordLink || passwordHelp) && (
            <div className="auth-form__row-end">
              {forgotPasswordLink
                ? <TextLink {...forgotLinkProps} className="text-sm">{m.account_auth_forgot_password()}</TextLink>
                : passwordHelp}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" block loading={loading} data-testid="login-submit">
            {loading ? m.account_auth_signing_in_ellipsis() : m.account_social_action_login()}
          </Button>
        </form>
      </FormProvider>
    </>
  )
}
