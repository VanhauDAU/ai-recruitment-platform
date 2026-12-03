import { ArrowRightIcon, CircleCheckIcon, CircleXIcon, LockIcon, MailIcon, PhoneIcon, UserIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import {
  AuthLogo,
  AuthMascot,
  checkRegistrationEmail,
  getAuthDestination,
  getReturnUrl,
  register,
  RegistrationClosedNotice,
  SocialLoginButtons,
} from '@/features/common/account/auth'
import { settingText, useSiteSettings } from '@/entities/system/site-settings'
import { passwordError, PasswordRequirements, validatePassword } from '@/entities/account/account'
import { useSession } from '@/entities/account/session'
import { m } from '@/shared/config/i18n'
import './register.css'
import { Alert, Checkbox, FormField, Input, PasswordInput, Spinner } from '@/shared/ui/core'

// Link văn bản pháp lý lấy từ cấu hình (nhóm Pháp lý & đồng ý); chưa có trang thì chỉ hiện chữ.
function LegalLink({ href, children }) {
  const url = settingText(href)
  if (!url) return <span className="font-semibold">{children}</span>
  return (
    <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-[var(--brand-primary)] hover:underline">
      {children}
    </a>
  )
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const EMPTY = { full_name: '', email: '', password: '', confirm_password: '', terms: false }
const LABEL = 'text-sm font-semibold text-gray-700 dark:text-gray-300'
const CONTROL = '!rounded-full !h-11 !text-base'

// Trạng thái kiểm tra email hiện bằng biểu tượng trong ô để form không đổi chiều cao.
const EMAIL_STATUS_ICON = {
  checking: <Spinner size={14} />,
  available: <CircleCheckIcon aria-hidden className="text-[#52c41a]" />,
  taken: <CircleXIcon aria-hidden className="text-[#ff4d4f]" />,
}

export default function Register() {
  const { settings, siteName } = useSiteSettings()
  const { setCurrentUser } = useSession()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { executeRecaptcha } = useGoogleReCaptcha()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState('social')
  const [activeMascotField, setActiveMascotField] = useState(null)
  const [passwordVisibility, setPasswordVisibility] = useState({ password: false, confirm_password: false })
  const [validationFailed, setValidationFailed] = useState(false)
  const [emailCheck, setEmailCheck] = useState({ status: 'idle', message: '' })
  const form = useAppForm({ defaultValues: EMPTY })
  const [fullName = '', email = '', password = '', confirmPassword = '', termsAccepted] = useWatch({
    control: form.control,
    name: ['full_name', 'email', 'password', 'confirm_password', 'terms'],
  })
  const registrationReady = (
    fullName.trim().length > 0
    && emailCheck.status === 'available'
    && Boolean(password) && !passwordError(password)
    && confirmPassword === password
    && Boolean(termsAccepted)
  )

  useEffect(() => {
    const normalized = email.trim().toLowerCase()
    if (!EMAIL_PATTERN.test(normalized)) {
      setEmailCheck({ status: 'idle', message: '' })
      return undefined
    }

    const controller = new AbortController()
    let isCurrent = true
    const timer = setTimeout(async () => {
      setEmailCheck({ status: 'checking', message: '' })
      try {
        const available = await checkRegistrationEmail(normalized, { signal: controller.signal })
        if (!isCurrent) return
        setEmailCheck(available
          ? { status: 'available', message: '' }
          : { status: 'taken', message: 'Email này đã được sử dụng.' })
      } catch (err) {
        if (!isCurrent || err.code === 'ERR_CANCELED' || controller.signal.aborted) return
        setEmailCheck({ status: 'unavailable', message: 'Chưa kiểm tra được email, bạn vẫn có thể đăng ký.' })
      }
    }, 500)

    return () => {
      isCurrent = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [email])

  function clearPasswords() {
    form.resetField('password')
    form.resetField('confirm_password')
  }

  function switchMode(nextMode) {
    setError('')
    setMode(nextMode)
  }

  function focusMascotField(field) {
    setValidationFailed(false)
    setActiveMascotField(field)
  }

  async function onFinish(values) {
    if (emailCheck.status === 'taken') {
      form.setError('email', { type: 'server', message: 'Email này đã được sử dụng.' })
      return
    }
    if (!executeRecaptcha) {
      clearPasswords()
      setError('Captcha chưa sẵn sàng, vui lòng thử lại.')
      return
    }
    setError('')
    setValidationFailed(false)
    setActiveMascotField(null)
    setLoading(true)
    try {
      const captchaToken = await executeRecaptcha('register')
      const payload = {
        full_name: values.full_name,
        email: values.email,
        password: values.password,
      }
      const result = await register({ ...payload, role: 'candidate', captcha_token: captchaToken, portal: 'main' })
      // Đăng ký xong đăng nhập luôn; email chưa xác thực -> banner nhắc xác thực ở layout.
      setCurrentUser(result.user)
      message.success('Đăng ký thành công.', toastSoundOptions('celebrate'))
      navigate(getAuthDestination({ user: result.user, returnUrl: getReturnUrl(searchParams) }), { replace: true })
    } catch (err) {
      clearPasswords()
      if (err.response?.status === 429) {
        setError('Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.')
      } else {
        setError(getApiErrorMessage(err, 'Đăng ký thất bại. Vui lòng thử lại.'))
      }
    } finally {
      setLoading(false)
    }
  }

  if (settings.candidate_allow_registration === false) {
    return (
      <div className="w-full">
        <AuthLogo className="mb-4" />
        <RegistrationClosedNotice loginPath="/dang-nhap" />
      </div>
    )
  }

  return (
    <div className="reg-page w-full">
      {/* Tiêu đề */}
      <div className="reg-heading">
        <AuthLogo className="reg-logo" />
        <div>
          <h2 className="text-xl font-bold leading-tight text-gray-900 dark:text-white">Đăng ký</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Tạo tài khoản miễn phí, tìm kiếm hơn 60.000 việc làm.
          </p>
        </div>
      </div>

      <AuthMascot
        activeField={activeMascotField === 'email' ? 'email' : activeMascotField ? 'password' : null}
        error={Boolean(error)}
        invalid={validationFailed}
        loading={loading}
        passwordVisible={Boolean(activeMascotField && passwordVisibility[activeMascotField])}
        success={registrationReady}
      />

      {mode === 'social' ? (
        <>
          <SocialLoginButtons portal="main" action={m.account_social_action_register()} />
          <div className="reg-divider">Hoặc</div>
          <button
            type="button"
            onClick={() => switchMode('email')}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-[var(--brand-primary)] bg-white px-6 text-sm font-bold text-[var(--brand-primary)] transition hover:bg-green-50 cursor-pointer dark:bg-zinc-800"
          >
            <MailIcon />
            Đăng ký bằng email
          </button>
        </>
      ) : (
        <>
          {error && (
            <Alert tone="error" title={error} className="mb-4 !rounded-xl" onClose={() => setError('')} />
          )}

          <FormProvider {...form}>
            <form
              noValidate
              onSubmit={form.handleSubmit(onFinish, () => {
                clearPasswords()
                setActiveMascotField(null)
                setValidationFailed(true)
              })}
            >
              <div className="reg-grid">
                <FormField
                  name="full_name"
                  required={false}
                  label={<span className={LABEL}>Họ và tên</span>}
                  rules={{ required: 'Vui lòng nhập họ tên' }}
                >
                  <Input size="lg" prefix={<UserIcon />} autoComplete="name" placeholder="Nhập họ và tên" className={CONTROL} />
                </FormField>
                <FormField
                  name="email"
                  required={false}
                  label={<span className={LABEL}>Email</span>}
                  rules={{
                    required: 'Vui lòng nhập email',
                    pattern: { value: EMAIL_PATTERN, message: 'Email không hợp lệ' },
                  }}
                  description={emailCheck.message || undefined}
                  className={emailCheck.status === 'taken' ? 'reg-email--taken' : undefined}
                >
                  {({ fieldState, ...field }) => (
                    <Input
                      {...field}
                      size="lg"
                      autoComplete="email"
                      prefix={<MailIcon />}
                      suffix={EMAIL_STATUS_ICON[emailCheck.status]}
                      invalid={emailCheck.status === 'taken' || Boolean(fieldState.error)}
                      placeholder="ten@email.com"
                      onFocus={() => focusMascotField('email')}
                      onBlur={() => {
                        field.onBlur()
                        setActiveMascotField(null)
                      }}
                      className={CONTROL}
                    />
                  )}
                </FormField>
                <FormField
                  name="password"
                  required={false}
                  label={<span className={LABEL}>Mật khẩu</span>}
                  rules={{ required: 'Vui lòng nhập mật khẩu', validate: validatePassword() }}
                >
                  {({ fieldState: _fieldState, ...field }) => (
                    <PasswordInput
                      {...field}
                      size="lg"
                      autoComplete="new-password"
                      prefix={<LockIcon />}
                      placeholder="Nhập mật khẩu"
                      onFocus={() => focusMascotField('password')}
                      onBlur={() => {
                        field.onBlur()
                        setActiveMascotField(null)
                      }}
                      visible={passwordVisibility.password}
                      onVisibleChange={(visible) => {
                        setPasswordVisibility((current) => ({ ...current, password: visible }))
                        focusMascotField('password')
                      }}
                      className={CONTROL}
                    />
                  )}
                </FormField>
                {password && (
                  <div className="reg-requirements">
                    <PasswordRequirements password={password} />
                  </div>
                )}
                <FormField
                  name="confirm_password"
                  required={false}
                  label={<span className={LABEL}>Xác nhận mật khẩu</span>}
                  rules={{
                    required: 'Vui lòng xác nhận mật khẩu',
                    validate: (value, values) => !value || value === values.password || 'Mật khẩu xác nhận không khớp',
                    deps: ['password'],
                  }}
                >
                  {({ fieldState: _fieldState, ...field }) => (
                    <PasswordInput
                      {...field}
                      size="lg"
                      autoComplete="new-password"
                      prefix={<LockIcon />}
                      placeholder="Nhập lại mật khẩu"
                      onFocus={() => focusMascotField('confirm_password')}
                      onBlur={() => {
                        field.onBlur()
                        setActiveMascotField(null)
                      }}
                      visible={passwordVisibility.confirm_password}
                      onVisibleChange={(visible) => {
                        setPasswordVisibility((current) => ({ ...current, confirm_password: visible }))
                        focusMascotField('confirm_password')
                      }}
                      className={CONTROL}
                    />
                  )}
                </FormField>
              </div>
              <FormField
                name="terms"
                valuePropName="checked"
                className="reg-terms"
                rules={{ validate: (value) => Boolean(value) || 'Bạn cần đồng ý với điều khoản để tiếp tục' }}
              >
                <Checkbox>
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    Tôi đã đọc và đồng ý với{' '}
                    <LegalLink href={settings.legal_terms_url}>Điều khoản dịch vụ</LegalLink>{' '}
                    và{' '}
                    <LegalLink href={settings.legal_privacy_url}>Chính sách quyền riêng tư</LegalLink>{' '}
                    của {siteName}.
                  </span>
                </Checkbox>
              </FormField>
              <button
                type="submit"
                disabled={loading}
                className="reg-submit flex h-11 w-full items-center justify-center gap-2.5 rounded-full px-6 text-base font-bold text-white cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="white" strokeWidth="4"/>
                      <path className="opacity-75" fill="white" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg>
                    Đang tạo tài khoản...
                  </>
                ) : (
                  <>
                    Đăng ký
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-white/20">
                      <ArrowRightIcon className="text-xs" />
                    </span>
                  </>
                )}
              </button>
            </form>
          </FormProvider>
        </>
      )}

      <div className="reg-footer text-sm text-gray-500 dark:text-gray-400">
        {mode === 'email' && (
          <button
            type="button"
            onClick={() => switchMode('social')}
            className="cursor-pointer font-semibold text-gray-700 hover:text-[var(--brand-primary)] dark:text-gray-200"
          >
            Dùng tài khoản mạng xã hội
          </button>
        )}
        <p>
          Đã có tài khoản?{' '}
          <Link to={`/dang-nhap${searchParams.toString() ? `?${searchParams.toString()}` : ''}`} className="font-semibold text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)] hover:underline transition-colors">
            Đăng nhập ngay
          </Link>
        </p>
      </div>

      <p className="reg-support text-xs text-gray-500 dark:text-gray-400">
        Cần hỗ trợ? Gọi{' '}
        <a href="tel:0777464347" className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)] hover:underline">
          <PhoneIcon className="text-[11px]" />
          0777 46 43 47
        </a>
        {' '}(Giờ hành chính)
      </p>
    </div>
  )
}
