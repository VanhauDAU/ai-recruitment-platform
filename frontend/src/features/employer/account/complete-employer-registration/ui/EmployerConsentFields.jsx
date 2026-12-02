import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { employerMarketingPath } from '@/shared/config/portals'
import { Checkbox, FormField, TextLink } from '@/shared/ui/core'

/** Đồng ý điều khoản (bắt buộc) và nhận tin tiếp thị; `compact` bỏ khung và lời dẫn. */
export default function EmployerConsentFields({ compact = false }) {
  const { siteName } = useSiteSettings()
  return (
    <div className={compact ? 'flex flex-col gap-3' : 'flex flex-col gap-3 rounded-lg border border-line bg-brand-soft p-4'}>
      {!compact && <p className="text-sm leading-6 text-fg-muted">{m.employer_account_consent_intro({ siteName })}</p>}
      <FormField name="terms_accepted" valueProp="checked" required rules={{ validate: (value) => value === true || m.employer_account_consent_required() }}>
        <Checkbox>
          {m.employer_account_consent_terms_before()}{' '}
          <TextLink to={employerMarketingPath('/dieu-khoan-dich-vu')} target="_blank" className="font-semibold">{m.employer_account_consent_terms_link()}</TextLink>
          {' '}{m.employer_account_consent_and()}{' '}
          <TextLink to={employerMarketingPath('/chinh-sach-quyen-rieng')} target="_blank" className="font-semibold">{m.employer_account_consent_privacy_link()}</TextLink>.
        </Checkbox>
      </FormField>
      <FormField name="marketing_opt_in" valueProp="checked">
        <Checkbox>{m.employer_account_consent_marketing()}</Checkbox>
      </FormField>
    </div>
  )
}
