import { MailIcon, PhoneIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AuthLogo, AuthMascot, RegistrationClosedNotice, SocialLoginButtons } from '@/features/common/account/auth'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { useRegisterForm } from './model/use-register-form'
import RegisterEmailForm from './ui/RegisterEmailForm'
import './register.css'

export default function Register() {
  const { settings } = useSiteSettings()
  const [searchParams] = useSearchParams()
  const [mode, setMode] = useState('social')
  const registration = useRegisterForm()

  function switchMode(nextMode) {
    registration.setError('')
    setMode(nextMode)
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

      <AuthMascot {...registration.mascot} />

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
        <RegisterEmailForm registration={registration} />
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
