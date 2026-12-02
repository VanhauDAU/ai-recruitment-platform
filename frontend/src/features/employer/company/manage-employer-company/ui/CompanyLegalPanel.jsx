import { LinkIcon, PencilIcon, PlusIcon } from 'lucide-react'
import { useRef } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { Button, Checkbox, FormField, Input, RadioGroup } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { companyTaxCodeValidationError } from '../model/company-form'
import { useObjectUrl } from '@/shared/hooks/use-object-urls'
import { controlOf, FULL, GRID } from './form-layout'

/** Chứng minh tên thương mại đã chọn (tệp vừa chọn, tệp đã nộp hoặc website). */
function TradeProofLink({ proof }) {
  const objectUrl = useObjectUrl(proof.file)
  const website = proof.source_type === 'website'
  const href = proof.file ? objectUrl : proof.file_url
  return (
    <a
      href={href || undefined}
      target="_blank"
      rel="noreferrer"
      className="ds-link inline-flex min-w-0 items-center gap-1.5"
      title={website ? proof.file_url : m.employer_company_form_open_trade_proof()}
    >
      <LinkIcon aria-hidden className="size-4 shrink-0" />
      <span className="truncate">{website ? proof.file_url : m.employer_company_form_trade_proof_document()}</span>
    </a>
  )
}

/** Loại hình, mã số thuế, tên pháp lý và tên thương mại (kèm giấy tờ chứng minh). */
export default function CompanyLegalPanel({ catalogs, initialValues, isEdit, tradeNameRequired, onTradeNameTouched, tradeProof, onEditTradeProof, disabled }) {
  const { getValues, setValue, trigger } = useFormContext()
  const [businessType, sameTradeName] = useWatch({ name: ['business_type', 'trade_name_same_as_registered'] })
  const tradeNameBackup = useRef(initialValues.trade_name || '')
  const household = businessType === 'household'

  return (
    <Panel
      title={m.employer_company_form_legal_section()}
      description={household ? m.employer_company_form_tax_alert_household() : m.employer_company_form_tax_alert_company()}
    >
      <div className={GRID}>
        <FormField name="business_type" label={m.employer_company_form_business_type()} group className={FULL} rules={{ required: m.employer_company_form_business_type_required() }}>
          <RadioGroup direction="row" options={catalogs.business_types || []} disabled={disabled} />
        </FormField>
        <FormField
          name="tax_code"
          label={household ? m.employer_company_form_tax_code_household() : m.employer_company_tax_code()}
          required
          rules={{
            // Mã số thuế cũ không đúng định dạng vẫn giữ được khi không sửa.
            validate: (value) => (isEdit && value === initialValues.tax_code) || companyTaxCodeValidationError(value) || true,
          }}
        >
          <Input inputMode="numeric" maxLength={13} placeholder="0101234567" disabled={disabled} />
        </FormField>
        <FormField
          name="company_name"
          label={household ? m.employer_company_form_name_household() : m.employer_company_form_name_company()}
          rules={{
            validate: (value) => Boolean(value?.trim())
              || (household ? m.employer_company_form_name_required_household() : m.employer_company_form_name_required_company()),
          }}
          required
        >
          {(field) => (
            <Input
              {...controlOf(field)}
              disabled={disabled}
              onChange={(event) => {
                field.onChange(event)
                if (getValues('trade_name_same_as_registered')) setValue('trade_name', event.target.value)
              }}
            />
          )}
        </FormField>
        <FormField name="trade_name_same_as_registered" valueProp="checked" className={FULL}>
          {(field) => (
            <Checkbox
              checked={field.checked}
              disabled={disabled}
              onChange={(checked) => {
                field.onChange(checked)
                onTradeNameTouched()
                if (checked) {
                  tradeNameBackup.current = getValues('trade_name') || tradeNameBackup.current
                  setValue('trade_name', getValues('company_name') || '')
                } else {
                  setValue('trade_name', tradeNameBackup.current)
                }
                trigger('trade_name')
              }}
            >
              {m.employer_company_form_same_trade_name()}
            </Checkbox>
          )}
        </FormField>
        <FormField
          name="trade_name"
          label={m.employer_company_form_trade_name()}
          required={tradeNameRequired}
          rules={{ validate: (value) => !tradeNameRequired || Boolean(value?.trim()) || m.employer_company_form_trade_name_required() }}
        >
          {(field) => (
            <Input
              {...controlOf(field)}
              disabled={disabled || sameTradeName}
              onChange={(event) => {
                field.onChange(event)
                onTradeNameTouched()
              }}
            />
          )}
        </FormField>
        {!sameTradeName && (
          <div className="flex min-w-0 flex-wrap items-center gap-2 md:pt-7">
            {tradeProof ? (
              <>
                <TradeProofLink proof={tradeProof} />
                <Button variant="ghost" size="sm" icon={<PencilIcon aria-hidden />} disabled={disabled} onClick={onEditTradeProof}>
                  {m.employer_company_form_edit()}
                </Button>
              </>
            ) : (
              <Button variant="ghost" size="sm" icon={<PlusIcon aria-hidden />} disabled={disabled} onClick={onEditTradeProof}>
                {m.employer_company_form_add_trade_proof()}
              </Button>
            )}
          </div>
        )}
      </div>
    </Panel>
  )
}
