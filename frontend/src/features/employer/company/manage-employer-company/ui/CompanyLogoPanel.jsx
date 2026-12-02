import { useFormContext, useWatch } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Avatar, Checkbox, FileDrop, FormField } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { COMPANY_IMAGE_ACCEPT } from '../model/company-form'
import { useObjectUrl } from '@/shared/hooks/use-object-urls'

/** Logo: ảnh hiện tại/ảnh mới chọn, ô chọn tệp và lựa chọn "không có logo". */
export default function CompanyLogoPanel({ uploads, currentUrl, disabled, household }) {
  const { setValue } = useFormContext()
  const hasNoLogo = useWatch({ name: 'has_no_logo' })
  const preview = useObjectUrl(uploads.logoFile)
  const label = household ? m.employer_company_form_logo_household() : m.employer_company_form_logo_company()
  const src = hasNoLogo ? '' : preview || currentUrl || ''

  return (
    <Panel title={label}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar variant="logo" size={88} src={src || undefined} name={label} alt={src ? label : ''} />
        <div className="grid min-w-0 flex-1 gap-3">
          <FileDrop
            compact
            accept={COMPANY_IMAGE_ACCEPT}
            maxSizeMb={5}
            disabled={disabled}
            title={m.employer_company_form_choose_logo()}
            hint={m.employer_company_form_logo_hint()}
            onFiles={([file]) => uploads.chooseLogo(file) && setValue('has_no_logo', false, { shouldDirty: true })}
            onReject={(errors) => errors.forEach((error) => message.error(error))}
          />
          <FormField name="has_no_logo" valueProp="checked">
            {(field) => (
              <Checkbox
                checked={field.checked}
                disabled={disabled}
                onChange={(checked) => {
                  field.onChange(checked)
                  if (checked) uploads.clearLogo()
                }}
              >
                {m.employer_company_form_no_logo()}
              </Checkbox>
            )}
          </FormField>
        </div>
      </div>
    </Panel>
  )
}
