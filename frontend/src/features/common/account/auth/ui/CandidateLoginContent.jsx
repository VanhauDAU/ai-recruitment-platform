import { SupportContact } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { TextLink } from '@/shared/ui/core'
import AuthLogo from './AuthLogo'
import LoginForm from './LoginForm'
import SocialLoginButtons from './SocialLoginButtons'
import './auth.css'

// Cổng ứng viên. `onSuccess`: nhúng trong popup thì gọi callback thay vì điều hướng tới
// trang đích, để nơi gọi tự xử lý (đóng popup, ở lại trang...).
export default function CandidateLoginContent({ onSuccess }) {
  return (
    <div className="w-full">
      {/* Trong popup, tiêu đề nằm ở đầu hộp thoại. */}
      {!onSuccess && (
        <header className="auth-head">
          <AuthLogo />
          <h2 className="auth-head__title">{m.account_auth_candidate_welcome()}</h2>
        </header>
      )}

      <SocialLoginButtons portal="main" action={m.account_social_action_login()} onSuccess={onSuccess} />
      <p className="auth-divider my-4">{m.account_auth_or_email()}</p>

      {/* Trong popup mascot định vị theo khung hộp thoại nên tựa lên mép trên của sheet. */}
      <LoginForm portal="main" expectedRoles={['candidate']} onSuccess={onSuccess} withMascot />

      <p className="auth-note">
        {m.account_auth_no_account()}{' '}
        <TextLink to="/dang-ky" className="font-semibold">{m.account_auth_register_now()}</TextLink>
      </p>

      {/* Trong popup trên điện thoại ẩn hotline để form gọn trong một màn hình. */}
      <p className={`auth-help ${onSuccess ? 'hidden sm:block' : ''}`}>
        {m.account_auth_help_question()} {m.account_auth_help_call()}{' '}
        <SupportContact className="font-semibold text-brand-strong hover:underline" />{' '}
        {m.account_auth_help_hours()}
      </p>
    </div>
  )
}
