// State + nghiệp vụ của form đăng ký ứng viên bằng email; trang Register chỉ ghép UI.
import { useEffect, useState } from 'react'
import { useWatch } from 'react-hook-form'
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3'
import { useNavigate, useSearchParams } from 'react-router'
import { getAuthDestination, checkRegistrationEmail, register } from '@/features/common/account/auth'
import { getReturnUrl } from '@/shared/lib/return-url'
import { passwordError } from '@/entities/account/account'
import { useSession } from '@/entities/account/session'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { useAppForm } from '@/shared/lib/forms'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { toast } from '@/shared/lib/toast'

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const EMPTY = { full_name: '', email: '', password: '', confirm_password: '', terms: false }
const IDLE_CHECK = { status: 'idle', message: '' }

/**
 * Kiểm tra email còn trống (gõ dừng 500ms mới hỏi máy chủ). Kết quả gắn với email đã hỏi,
 * nên email chưa hợp lệ hoặc chưa kịp hỏi luôn là `idle`, không cần effect đặt lại.
 */
function useRegistrationEmailCheck(email) {
  const normalized = email.trim().toLowerCase()
  const valid = EMAIL_PATTERN.test(normalized)
  const [check, setCheck] = useState({ email: '', ...IDLE_CHECK })

  useEffect(() => {
    if (!valid) return undefined
    const controller = new AbortController()
    let isCurrent = true
    const timer = setTimeout(async () => {
      setCheck({ email: normalized, status: 'checking', message: '' })
      try {
        const available = await checkRegistrationEmail(normalized, { signal: controller.signal })
        if (!isCurrent) return
        setCheck(available
          ? { email: normalized, status: 'available', message: '' }
          : { email: normalized, status: 'taken', message: 'Email này đã được sử dụng.' })
      } catch (err) {
        if (!isCurrent || err.code === 'ERR_CANCELED' || controller.signal.aborted) return
        setCheck({ email: normalized, status: 'unavailable', message: 'Chưa kiểm tra được email, bạn vẫn có thể đăng ký.' })
      }
    }, 500)

    return () => {
      isCurrent = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [normalized, valid])

  return valid && check.email === normalized ? check : IDLE_CHECK
}

export function useRegisterForm() {
  const { setCurrentUser } = useSession()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { executeRecaptcha } = useGoogleReCaptcha()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [activeMascotField, setActiveMascotField] = useState(null)
  const [passwordVisibility, setPasswordVisibility] = useState({ password: false, confirm_password: false })
  const [validationFailed, setValidationFailed] = useState(false)
  const form = useAppForm({ defaultValues: EMPTY })
  const [fullName = '', email = '', password = '', confirmPassword = '', termsAccepted] = useWatch({
    control: form.control,
    name: ['full_name', 'email', 'password', 'confirm_password', 'terms'],
  })
  const emailCheck = useRegistrationEmailCheck(email)
  const registrationReady = (
    fullName.trim().length > 0
    && emailCheck.status === 'available'
    && Boolean(password) && !passwordError(password)
    && confirmPassword === password
    && Boolean(termsAccepted)
  )

  function clearPasswords() {
    form.resetField('password')
    form.resetField('confirm_password')
  }

  function focusMascotField(field) {
    setValidationFailed(false)
    setActiveMascotField(field)
  }

  function setPasswordVisible(field, visible) {
    setPasswordVisibility((current) => ({ ...current, [field]: visible }))
    focusMascotField(field)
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
      toast.success('Đăng ký thành công.', toastSoundOptions('celebrate'))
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

  function onInvalid() {
    clearPasswords()
    setActiveMascotField(null)
    setValidationFailed(true)
  }

  return {
    form,
    error,
    setError,
    loading,
    emailCheck,
    password,
    passwordVisibility,
    setPasswordVisible,
    focusMascotField,
    blurMascotField: () => setActiveMascotField(null),
    submit: form.handleSubmit(onFinish, onInvalid),
    // Trạng thái cho linh vật: nhìn ô email / che mắt ở ô mật khẩu, vui khi form đủ điều kiện.
    mascot: {
      activeField: activeMascotField === 'email' ? 'email' : activeMascotField ? 'password' : null,
      error: Boolean(error),
      invalid: validationFailed,
      loading,
      passwordVisible: Boolean(activeMascotField && passwordVisibility[activeMascotField]),
      success: registrationReady,
    },
  }
}
