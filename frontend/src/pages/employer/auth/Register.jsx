import { AuthLogo, RegistrationClosedNotice, SocialLoginButtons } from '@/features/common/account/auth'
import { EmployerConsentFields, EmployerRegistrationFields } from '@/features/employer/account/complete-employer-registration'
import { EmployerRegisterForm, RegistrationRules } from '@/features/employer/account/register-employer'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_COMPLETE_PROFILE_URL, employerAppPath } from '@/shared/config/portals'
import { Badge, TextLink } from '@/shared/ui/core'

function LoginPrompt({ className = '' }) {
  return (
    <p className={`text-sm text-fg-subtle ${className}`}>
      {m.employer_account_register_have_account()}{' '}
      <TextLink to={employerAppPath('/dang-nhap')} className="font-semibold">{m.employer_account_register_login_now()}</TextLink>
    </p>
  )
}

export default function EmployerRegister() {
  const { settings } = useSiteSettings()

  if (settings.employer_allow_registration === false) {
    return <RegistrationClosedNotice loginPath={employerAppPath('/dang-nhap')} />
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <AuthLogo align="start" />
          <Badge tone="brand">{m.employer_account_register_badge()}</Badge>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-fg sm:text-3xl">{m.employer_account_register_title()}</h1>
        <p className="max-w-2xl text-sm leading-6 text-fg-subtle">{m.employer_account_register_subtitle()}</p>
        {/* Điện thoại: lối đăng nhập ngay đầu trang, không phải cuộn hết form. */}
        <LoginPrompt className="sm:hidden" />
      </header>
      <RegistrationRules />
      <EmployerRegisterForm
        consentFields={<EmployerConsentFields compact />}
        detailsFields={<EmployerRegistrationFields />}
        renderSocial={({ disabled, onBeforeRedirect }) => (
          <SocialLoginButtons
            portal="employer"
            action={m.account_social_action_register()}
            appearance="employer"
            disabled={disabled}
            next={EMPLOYER_COMPLETE_PROFILE_URL}
            onBeforeRedirect={onBeforeRedirect}
          />
        )}
      />
      <LoginPrompt className="hidden text-center sm:block" />
    </div>
  )
}
