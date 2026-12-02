import { ArrowLeftIcon, ArrowRightIcon, InfoIcon, LockIcon, MailIcon } from 'lucide-react'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { PasswordRequirements, validatePassword } from '@/entities/account/account'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { Alert, Button, FormField, Input, PasswordInput } from '@/shared/ui/core'
import { shouldSubmitRegistrationOnEnter } from '../model/registration-keyboard'
import { EMAIL_PATTERN, useRegisterEmployer } from '../model/use-register-employer'

const STEPS = 2

function StepTitle({ step, title, description }) {
  return (
    <div className="border-b border-line pb-4">
      <p className="mb-2 flex items-center gap-2.5 text-xs font-semibold text-brand-strong">
        <span className="flex gap-1" aria-hidden>
          {Array.from({ length: STEPS }, (_, index) => (
            <i key={index} className={`h-1 w-7 rounded-full ${index < step ? 'bg-brand' : 'bg-line'}`} />
          ))}
        </span>
        {m.employer_account_register_step_progress({ current: step, total: STEPS })}
      </p>
      <h2 className="text-lg font-semibold text-fg">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-fg-subtle">{description}</p>
    </div>
  )
}

/**
 * Form đăng ký NTD hai bước. Trang ghép các khối dùng chung: `consentFields` (đồng ý điều
 * khoản), `detailsFields` (thông tin người đăng ký) và `renderSocial({ disabled,
 * onBeforeRedirect })` (đăng ký bằng Google, chỉ mở khi đã đồng ý điều khoản).
 */
export default function EmployerRegisterForm({ consentFields, detailsFields, renderSocial }) {
  const registration = useRegisterEmployer()
  const { form, step } = registration
  const isDesktop = useMediaQuery('(min-width: 640px)')
  const [passwordFocused, setPasswordFocused] = useState(false)
  const [password, termsAccepted] = form.watch(['password', 'terms_accepted'])

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={registration.submit}
        onKeyDown={(event) => {
          if (!shouldSubmitRegistrationOnEnter(event)) return
          event.preventDefault()
          registration.submit()
        }}
      >
        {registration.error && <Alert tone="danger" title={registration.error} onClose={registration.clearError} />}
        {step === 1 ? (
          <>
            <StepTitle step={1} title={m.employer_account_register_step1_title()} description={m.employer_account_register_step1_desc()} />
            <div className="flex flex-col gap-3 border-b border-line pb-5">
              <p className="text-sm font-semibold text-fg">{m.employer_account_register_consent_prompt()}</p>
              {consentFields}
            </div>
            <div className="flex flex-col gap-2">
              {renderSocial({ disabled: !termsAccepted, onBeforeRedirect: registration.rememberSocialConsent })}
              {!termsAccepted && <p className="text-center text-xs text-fg-subtle">{m.employer_account_register_terms_for_google()}</p>}
            </div>
            <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-widest text-fg-faint before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
              {m.employer_account_register_or_email()}
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                name="email"
                label={m.employer_account_register_email_label()}
                className="md:col-span-2"
                description={(
                  <span className="mt-1 flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-xs leading-5 text-fg-muted">
                    <InfoIcon aria-hidden className="mt-0.5 shrink-0 text-warning" />
                    {m.employer_account_register_domain_warning()}
                  </span>
                )}
                rules={{
                  required: m.employer_account_register_email_required(),
                  pattern: { value: EMAIL_PATTERN, message: m.employer_account_register_email_invalid() },
                }}
              >
                {({ fieldState: _fieldState, ...field }) => (
                  <Input
                    {...field}
                    size="lg"
                    type="email"
                    autoFocus={isDesktop}
                    autoComplete="email"
                    prefix={<MailIcon aria-hidden />}
                    placeholder="hr@congty.vn"
                    onBlur={() => {
                      // Ô tự focus trên desktop: rời ô trống (bấm "Quy định", Google…) chưa báo
                      // lỗi bắt buộc; ô trống chỉ báo khi bấm "Tiếp tục".
                      if (field.value) field.onBlur()
                      registration.checkEmail()
                    }}
                  />
                )}
              </FormField>
              <FormField
                name="password"
                label={m.employer_account_register_password_label()}
                rules={{ required: m.employer_account_register_password_required(), validate: validatePassword('employer') }}
              >
                {({ fieldState: _fieldState, ...field }) => (
                  <PasswordInput
                    {...field}
                    size="lg"
                    autoComplete="new-password"
                    prefix={<LockIcon aria-hidden />}
                    placeholder={m.employer_account_register_password_placeholder()}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => {
                      field.onBlur()
                      setPasswordFocused(false)
                    }}
                  />
                )}
              </FormField>
              <FormField
                name="confirm_password"
                label={m.employer_account_register_confirm_label()}
                rules={{
                  required: m.employer_account_register_confirm_required(),
                  validate: (value, values) => value === values.password || m.employer_account_register_password_mismatch(),
                }}
              >
                <PasswordInput size="lg" autoComplete="new-password" prefix={<LockIcon aria-hidden />} placeholder={m.employer_account_register_confirm_label()} />
              </FormField>
              {passwordFocused && <PasswordRequirements password={password} policy="employer" className="md:col-span-2" />}
            </div>
            <Button type="submit" variant="primary" size="lg" block iconRight={<ArrowRightIcon aria-hidden />}>
              {m.employer_account_register_continue()}
            </Button>
          </>
        ) : (
          <>
            <StepTitle step={2} title={m.employer_account_register_step2_title()} description={m.employer_account_register_step2_desc()} />
            {detailsFields}
            <div className="flex flex-col-reverse gap-3 sm:grid sm:grid-cols-2">
              <Button size="lg" icon={<ArrowLeftIcon aria-hidden />} onClick={registration.backToAccount}>{m.employer_account_register_back()}</Button>
              <Button type="submit" variant="primary" size="lg" loading={registration.loading} iconRight={!registration.loading && <ArrowRightIcon aria-hidden />}>
                {registration.loading ? m.employer_account_register_submitting() : m.employer_account_register_submit()}
              </Button>
            </div>
          </>
        )}
      </form>
    </FormProvider>
  )
}
