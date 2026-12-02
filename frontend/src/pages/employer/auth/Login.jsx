import { AuthLogo, LoginForm, SocialLoginButtons } from '@/features/common/account/auth'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_FORGOT_PASSWORD_URL, employerAppPath, MAIN_LOGIN_URL } from '@/shared/config/portals'
import { TextLink } from '@/shared/ui/core'

// Cổng NTD. Điện thoại: form email lên trước, Google xuống dưới để ô nhập nằm trong màn hình đầu.
export default function EmployerLogin() {
  return (
    <div className="flex w-full flex-col gap-5">
      <header className="flex flex-col gap-2">
        <AuthLogo align="start" />
        <h1 className="mt-3 text-2xl font-bold text-fg sm:text-3xl">{m.employer_account_login_title()}</h1>
        <p className="text-sm leading-6 text-fg-subtle">{m.employer_account_login_subtitle()}</p>
      </header>

      <div className="flex flex-col gap-5">
        <div className="order-3 flex flex-col gap-5 sm:order-1">
          <SocialLoginButtons portal="employer" action={m.account_social_action_login()} appearance="employer" />
        </div>
        <p className="order-2 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest text-fg-faint before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
          <span className="sm:hidden">{m.employer_account_login_or()}</span>
          <span className="hidden sm:inline">{m.employer_account_login_or_email()}</span>
        </p>
        <div className="order-1 sm:order-3">
          <LoginForm portal="employer" expectedRoles={['employer']} forgotPasswordLink={EMPLOYER_FORGOT_PASSWORD_URL} />
        </div>
      </div>

      <footer className="flex flex-col gap-2 border-t border-line pt-5 text-center">
        <p className="text-sm text-fg-subtle">
          {m.employer_account_login_no_account()}{' '}
          <TextLink to={employerAppPath('/dang-ky')} className="font-semibold">{m.employer_account_login_register_now()}</TextLink>
        </p>
        <p className="text-xs text-fg-faint">
          {m.employer_account_login_are_you_candidate()}{' '}
          <TextLink href={MAIN_LOGIN_URL} quiet>{m.employer_account_login_candidate_portal()}</TextLink>
        </p>
      </footer>
    </div>
  )
}
