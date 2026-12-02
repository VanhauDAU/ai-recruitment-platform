import { useRef } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { Checkbox, Combobox, FormField, Input, Select } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import RichTextEditor from '@/shared/ui/rich-text/RichTextEditor'
import {
  COMPANY_DESCRIPTION_MIN_LENGTH,
  COMPANY_EMAIL_PATTERN,
  COMPANY_PHONE_PATTERN,
  companyDescriptionValidationError,
  isWebsiteUrl,
} from '../model/company-form'
import { controlOf, FULL, GRID } from './form-layout'


/** Lĩnh vực (nhiều, một lĩnh vực chính), quy mô, thị trường và khách hàng. */
export function CompanyOperationsPanel({ catalogs, industries, disabled }) {
  const { getValues, setValue } = useFormContext()
  const selected = useWatch({ name: 'industries' }) || []
  const options = industries.map((item) => ({ value: item.id, label: item.name }))

  return (
    <Panel title={m.employer_company_form_operations_section()}>
      <div className={GRID}>
        <FormField
          name="industries"
          label={m.employer_company_industries()}
          className={FULL}
          required
          rules={{ validate: (value) => (Array.isArray(value) && value.length > 0) || m.employer_company_form_industries_required() }}
        >
          {(field) => (
            <Combobox
              {...controlOf(field)}
              multiple
              disabled={disabled}
              options={options}
              placeholder={m.employer_company_form_industries_placeholder()}
              onChange={(values) => {
                field.onChange(values)
                if (!values.includes(getValues('primary_industry'))) setValue('primary_industry', null)
              }}
            />
          )}
        </FormField>
        <FormField name="primary_industry" label={m.employer_company_primary_industry()} rules={{ required: m.employer_company_form_primary_industry_required() }}>
          <Select
            disabled={disabled || !selected.length}
            options={options.filter((item) => selected.includes(item.value))}
            placeholder={selected.length ? m.employer_company_form_primary_industry_placeholder() : m.employer_company_form_primary_industry_disabled()}
          />
        </FormField>
        <FormField name="company_size" label={m.employer_company_form_company_size()} rules={{ required: m.employer_company_form_company_size_required() }}>
          <Select disabled={disabled} options={catalogs.company_sizes || []} />
        </FormField>
        <FormField name="markets" label={m.employer_company_markets()}>
          <Select multiple disabled={disabled} options={catalogs.markets || []} placeholder={m.employer_company_form_markets_placeholder()} />
        </FormField>
        <FormField name="target_customers" label={m.employer_company_target_customers()}>
          <Select multiple disabled={disabled} options={catalogs.target_customers || []} placeholder={m.employer_company_form_customers_placeholder()} />
        </FormField>
      </div>
    </Panel>
  )
}

/** Email, điện thoại, địa chỉ và website (hoặc "không có website"). */
export function CompanyContactPanel({ initialValues, disabled }) {
  const { getValues, setValue, trigger } = useFormContext()
  const hasNoWebsite = useWatch({ name: 'has_no_website' })
  const websiteBackup = useRef(initialValues.website_url || '')

  return (
    <Panel title={m.employer_company_form_contact_section()}>
      <div className={GRID}>
        <FormField
          name="email"
          label={m.employer_company_form_email()}
          rules={{ required: m.employer_company_form_email_invalid(), pattern: { value: COMPANY_EMAIL_PATTERN, message: m.employer_company_form_email_invalid() } }}
        >
          <Input type="email" disabled={disabled} />
        </FormField>
        <FormField
          name="phone"
          label={m.employer_company_phone()}
          rules={{ required: m.employer_company_form_phone_required(), pattern: { value: COMPANY_PHONE_PATTERN, message: m.employer_company_form_phone_invalid() } }}
        >
          <Input type="tel" disabled={disabled} />
        </FormField>
        <FormField
          name="address"
          label={m.employer_company_form_address()}
          className={FULL}
          required
          rules={{ validate: (value) => Boolean(value?.trim()) || m.employer_company_form_address_required() }}
        >
          <Input disabled={disabled} />
        </FormField>
        <FormField
          name="website_url"
          label="Website"
          className={FULL}
          required={!hasNoWebsite}
          rules={{
            validate: (value, values) => {
              if (values.has_no_website) return true
              if (!value?.trim()) return m.employer_company_form_website_required()
              return isWebsiteUrl(value.trim()) || m.employer_company_form_website_invalid()
            },
          }}
        >
          <Input type="url" inputMode="url" placeholder="https://congty.vn" disabled={disabled || hasNoWebsite} />
        </FormField>
        <FormField name="has_no_website" valueProp="checked" className={FULL}>
          {(field) => (
            <Checkbox
              checked={field.checked}
              disabled={disabled}
              onChange={(checked) => {
                field.onChange(checked)
                if (checked) {
                  websiteBackup.current = getValues('website_url') || websiteBackup.current
                  setValue('website_url', '')
                } else {
                  setValue('website_url', websiteBackup.current)
                }
                trigger('website_url')
              }}
            >
              {m.employer_company_form_no_website()}
            </Checkbox>
          )}
        </FormField>
      </div>
    </Panel>
  )
}

/** Mô tả (độ dài tối thiểu theo cấu hình hệ thống) và phúc lợi. */
export function CompanyAboutPanel({ initialValues, isEdit, disabled }) {
  const configured = useSiteSettings().settings.company_description_min_length
  const minLength = Number.isInteger(configured) ? configured : COMPANY_DESCRIPTION_MIN_LENGTH

  return (
    <Panel title={m.employer_company_form_about_section()}>
      <div className="grid gap-4">
        <FormField
          id="company-description"
          name="description"
          label={m.employer_company_description()}
          description={m.employer_company_form_description_extra({ min: minLength })}
          required
          rules={{
            // Mô tả cũ ngắn hơn mức hiện hành vẫn giữ được khi không sửa.
            validate: (value) => (isEdit && value === initialValues.description) || companyDescriptionValidationError(value, minLength) || true,
          }}
        >
          {(field) => (
            <RichTextEditor
              id="company-description"
              value={field.value || ''}
              onChange={field.onChange}
              error={Boolean(field.fieldState.error)}
              disabled={disabled}
              maxLength={10000}
              placeholder={m.employer_company_form_description_placeholder()}
            />
          )}
        </FormField>
        <FormField id="company-benefits" name="employee_benefits" label={m.employer_company_employee_benefits()}>
          {(field) => (
            <RichTextEditor
              id="company-benefits"
              value={field.value || ''}
              onChange={field.onChange}
              disabled={disabled}
              maxLength={10000}
              placeholder={m.employer_company_form_benefits_placeholder()}
            />
          )}
        </FormField>
      </div>
    </Panel>
  )
}
