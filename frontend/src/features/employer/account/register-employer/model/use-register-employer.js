import { useState } from 'react'
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3'
import { useNavigate } from 'react-router'
import { useSession } from '@/entities/account/session'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_ACCOUNT_VERIFY_URL } from '@/shared/config/portals'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { compactPhone } from '@/shared/lib/phone'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { message } from '@/shared/lib/toast'
import { isEmployerEmailAvailable, registerEmployer } from '../api/register-employer.api'

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ACCOUNT_FIELDS = ['terms_accepted', 'email', 'password', 'confirm_password']
const SERVER_FIELDS = ['email', 'password', 'full_name', 'gender', 'contact_phone', 'work_location', 'terms_accepted', 'marketing_opt_in']
const CONSENT_DRAFT_KEY = 'employer_registration_consent'
const DEFAULT_VALUES = {
  terms_accepted: false,
  marketing_opt_in: false,
  email: '',
  password: '',
  confirm_password: '',
  full_name: '',
  gender: '',
  contact_phone: '',
  work_location: null,
}

const scrollTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })

/**
 * Đăng ký NTD hai bước trên một form (giá trị bước trước được giữ khi chuyển bước): kiểm tra
 * email còn trống, reCAPTCHA, lỗi máy chủ về đúng ô và đúng bước, lưu đồng ý trước khi đăng
 * ký bằng Google.
 */
export function useRegisterEmployer() {
  const navigate = useNavigate()
  const { setCurrentUser } = useSession()
  const { executeRecaptcha } = useGoogleReCaptcha()
  const form = useAppForm({ defaultValues: DEFAULT_VALUES })
  const [step, setStep] = useState(1)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function checkEmail() {
    const email = form.getValues('email')?.trim()
    if (!EMAIL_PATTERN.test(email || '')) return true
    try {
      if (await isEmployerEmailAvailable(email)) return true
      form.setError('email', { type: 'taken', message: m.employer_account_register_email_taken() })
      return false
    } catch {
      return true // Kiểm tra trước chỉ để báo sớm; máy chủ vẫn chặn email trùng khi gửi.
    }
  }

  async function goToDetails() {
    const valid = await form.trigger(ACCOUNT_FIELDS, { shouldFocus: true })
    if (!valid || !(await checkEmail())) return
    setStep(2)
    scrollTop()
  }

  function backToAccount() {
    setStep(1)
    scrollTop()
  }

  function rememberSocialConsent() {
    sessionStorage.setItem(CONSENT_DRAFT_KEY, JSON.stringify({
      terms_accepted: form.getValues('terms_accepted') === true,
      marketing_opt_in: form.getValues('marketing_opt_in') === true,
    }))
  }

  function clearPasswords() {
    form.resetField('password')
    form.resetField('confirm_password')
  }

  async function register(values) {
    if (!executeRecaptcha) {
      clearPasswords()
      setStep(1)
      setError(m.employer_account_register_captcha_not_ready())
      return
    }
    setError('')
    setLoading(true)
    try {
      const result = await registerEmployer({
        email: values.email,
        password: values.password,
        full_name: values.full_name,
        gender: values.gender,
        contact_phone: compactPhone(values.contact_phone),
        work_location: values.work_location,
        terms_accepted: values.terms_accepted,
        marketing_opt_in: Boolean(values.marketing_opt_in),
        captcha_token: await executeRecaptcha('register'),
      })
      setCurrentUser(result.user)
      message.success(m.employer_account_register_success(), toastSoundOptions('celebrate'))
      sessionStorage.removeItem(CONSENT_DRAFT_KEY)
      navigate(`${EMPLOYER_ACCOUNT_VERIFY_URL}?registered=1`, { replace: true })
    } catch (err) {
      const fields = applyServerErrors(form, err, { fields: SERVER_FIELDS })
      if (fields.length) setStep(fields.some((name) => ACCOUNT_FIELDS.includes(name)) ? 1 : 2)
      if (err.response?.status === 429) setError(m.employer_account_register_rate_limited())
      else if (!fields.length) setError(getApiErrorMessage(err, m.employer_account_register_failed()))
    } finally {
      setLoading(false)
    }
  }

  const submit = form.handleSubmit((values) => (step === 1 ? goToDetails() : register(values)))

  return {
    form,
    step,
    error,
    clearError: () => setError(''),
    loading,
    submit,
    checkEmail,
    backToAccount,
    rememberSocialConsent,
  }
}
