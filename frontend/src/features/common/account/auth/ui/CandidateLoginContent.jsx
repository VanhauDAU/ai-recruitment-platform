import { SupportContact } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { TextLink } from '@/shared/ui/core'
import AuthLogo from './AuthLogo'
import LoginForm from './LoginForm'
import SocialLoginButtons from './SocialLoginButtons'
import './auth.css'

export default function CandidateLoginContent({ onSuccess }) {
  return (
    <div className="w-full">
      {!onSuccess && (
        <header className="auth-head">
          <AuthLogo />
          <h2 className="auth-head__title">{m.account_auth_candidate_welcome()}</h2>
        </header>
      )}

      <SocialLoginButtons portal="main" action={m.account_social_action_login()} onSuccess={onSuccess} />
      <p className="auth-divider my-4">{m.account_auth_or_email()}</p>

      <LoginForm portal="main" expectedRoles={['candidate']} onSuccess={onSuccess} withMascot={!onSuccess} />

      <p className="auth-note">
        {m.account_auth_no_account()}{' '}
        <TextLink to="/dang-ky" className="font-semibold">{m.account_auth_register_now()}</TextLink>
      </p>

      <p className={`auth-help ${onSuccess ? 'hidden sm:block' : ''}`}>
        {m.account_auth_help_question()} {m.account_auth_help_call()}{' '}
        <SupportContact className="font-semibold text-brand-strong hover:underline" />{' '}
        {m.account_auth_help_hours()}
      </p>
    </div>
  )
}
