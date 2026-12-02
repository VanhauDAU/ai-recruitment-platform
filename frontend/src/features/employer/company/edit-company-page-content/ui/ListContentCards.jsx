import { useQuery } from '@tanstack/react-query'
import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { getJobBenefits, jobKeys } from '@/entities/job/job'
import { getProvinces } from '@/entities/system/location'
import { m } from '@/shared/config/i18n'
import { Button, Checkbox, Combobox, FormField, Input } from '@/shared/ui/core'
import RichTextEditor from '@/shared/ui/rich-text/RichTextEditor'
import { cardStatus, changedFields, contentValue } from '../model/content-form'
import ContentCard from './ContentCard'

const asList = (data) => (Array.isArray(data) ? data : [])
// Khoá ghi chú theo mã phúc lợi; tiền tố chữ để react-hook-form không coi số là chỉ số mảng.
const noteKey = (id) => `b${id}`

function BenefitNotes({ catalogue, locked }) {
  const ids = useWatch({ name: 'benefit_ids' }) || []
  return ids.map((id) => {
    const name = catalogue.find((item) => item.id === id)?.name || m.employer_company_benefit_fallback()
    return (
      <FormField key={id} name={`benefit_notes.${noteKey(id)}`} defaultValue="" label={m.employer_company_benefit_note_label({ name })}>
        <Input disabled={locked} maxLength={160} />
      </FormField>
    )
  })
}

export function BenefitsCard({ page, readOnly }) {
  const form = page.content_form
  const limit = page.registry.limits?.benefits ?? 8
  const catalogueQuery = useQuery({ queryKey: jobKeys.benefits, queryFn: getJobBenefits, staleTime: 10 * 60_000 })
  const catalogue = asList(catalogueQuery.data)
  const benefits = (contentValue(form, 'benefits') || []).map(({ benefit_id: id, note }) => ({ benefit_id: id, note: note || '' }))
  const employeeBenefits = contentValue(form, 'employee_benefits') || ''
  const ids = benefits.map((item) => item.benefit_id)

  return (
    <ContentCard
      card="benefits"
      title={m.employer_company_benefits_title()}
      {...cardStatus(page, 'benefits')}
      readOnly={readOnly}
      defaultValues={{
        benefit_ids: ids,
        benefit_notes: Object.fromEntries(benefits.map((item) => [noteKey(item.benefit_id), item.note])),
        employee_benefits: employeeBenefits,
      }}
      // Lỗi theo chỉ số của `benefits` gắn vào ô ghi chú của phúc lợi tương ứng.
      errorName={([field, index, ...rest]) => {
        if (field === 'benefits') return typeof index === 'number' && rest[0] === 'note' ? ['benefit_notes', noteKey(ids[index])] : ['benefit_ids']
        return [field, index, ...rest].filter((part) => part !== undefined)
      }}
      toSubmission={(values) => ({
        changes: changedFields(
          {
            benefits: (values.benefit_ids || []).map((id) => ({ benefit_id: id, note: (values.benefit_notes?.[noteKey(id)] || '').trim() })),
            employee_benefits: values.employee_benefits || '',
          },
          { benefits, employee_benefits: employeeBenefits },
        ),
      })}
    >
      {({ locked }) => (
        <>
          <FormField name="benefit_ids" label={m.employer_company_benefits_label()} description={m.employer_company_benefits_extra({ limit })}>
            {({ value, onChange, onBlur }) => (
              <Combobox
                multiple
                disabled={locked}
                loading={catalogueQuery.isPending}
                placeholder={m.employer_company_benefits_placeholder()}
                options={catalogue.map((item) => ({ value: item.id, label: item.name }))}
                value={value || []}
                onBlur={onBlur}
                onChange={(next) => onChange(next.slice(0, limit))}
              />
            )}
          </FormField>
          <BenefitNotes catalogue={catalogue} locked={locked} />
          <FormField name="employee_benefits" label={m.employer_company_benefits_more_label()}>
            {({ value, onChange }) => (
              <RichTextEditor value={value || ''} onChange={onChange} maxLength={10000} disabled={locked} placeholder={m.employer_company_benefits_more_placeholder()} />
            )}
          </FormField>
        </>
      )}
    </ContentCard>
  )
}

const toOffice = (office) => ({
  label: (office?.label || '').trim(),
  address_line: (office?.address_line || '').trim(),
  province_id: office?.province_id ?? null,
  is_headquarters: Boolean(office?.is_headquarters),
})

function OfficeList({ limit, provinces, provincesLoading, locked }) {
  const { control, setValue } = useFormContext()
  const { fields, append, remove } = useFieldArray({ control, name: 'offices' })
  // Chỉ một trụ sở chính: chọn văn phòng này thì bỏ chọn các văn phòng khác.
  const markHeadquarters = (index) => fields.forEach((_, other) => {
    if (other !== index) setValue(`offices.${other}.is_headquarters`, false, { shouldDirty: true })
  })

  return (
    <div className="grid gap-3">
      {fields.map((field, index) => (
        <fieldset key={field.id} className="m-0 grid min-w-0 gap-3 rounded-lg border border-line p-3 sm:p-4">
          <legend className="px-1 text-sm font-semibold text-fg">{m.employer_company_office_legend({ index: index + 1 })}</legend>
          <div className="grid gap-3 md:grid-cols-2">
            <FormField name={`offices.${index}.label`} label={m.employer_company_office_name()}>
              <Input disabled={locked} maxLength={80} placeholder={m.employer_company_office_name_placeholder()} />
            </FormField>
            <FormField name={`offices.${index}.province_id`} label={m.employer_company_province()} rules={{ required: m.employer_company_province_required() }}>
              {({ value, onChange, onBlur }) => (
                <Combobox disabled={locked} loading={provincesLoading} options={provinces} value={value ?? null} onChange={onChange} onBlur={onBlur} placeholder={m.employer_company_province_placeholder()} />
              )}
            </FormField>
          </div>
          <FormField
            name={`offices.${index}.address_line`}
            label={m.employer_company_address()}
            rules={{ validate: (value) => Boolean(value?.trim()) || m.employer_company_office_address_required() }}
          >
            <Input disabled={locked} maxLength={255} />
          </FormField>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FormField name={`offices.${index}.is_headquarters`} valueProp="checked">
              {({ checked, onChange }) => (
                <Checkbox
                  checked={checked}
                  disabled={locked}
                  onChange={(next) => {
                    onChange(next)
                    if (next) markHeadquarters(index)
                  }}
                >
                  {m.employer_company_office_headquarters()}
                </Checkbox>
              )}
            </FormField>
            <Button variant="ghost" size="sm" danger icon={<Trash2Icon aria-hidden />} disabled={locked} onClick={() => remove(index)}>
              {m.employer_company_office_remove({ index: index + 1 })}
            </Button>
          </div>
        </fieldset>
      ))}
      <Button
        className="justify-self-start"
        icon={<PlusIcon aria-hidden />}
        disabled={locked || fields.length >= limit}
        onClick={() => append({ label: '', address_line: '', province_id: null, is_headquarters: fields.length === 0 })}
      >
        {m.employer_company_office_add({ count: fields.length, limit })}
      </Button>
    </div>
  )
}

export function OfficesCard({ page, readOnly }) {
  const limit = page.registry.limits?.offices ?? 10
  const offices = (contentValue(page.content_form, 'offices') || []).map(toOffice)
  const provincesQuery = useQuery({ queryKey: ['locations', 'provinces'], queryFn: getProvinces, staleTime: 10 * 60_000 })
  const provinces = asList(provincesQuery.data).map((item) => ({ value: item.id, label: item.name }))

  return (
    <ContentCard
      card="offices"
      title={m.employer_company_offices_title()}
      {...cardStatus(page, 'offices')}
      readOnly={readOnly}
      defaultValues={{ offices }}
      toSubmission={(values) => ({ changes: changedFields({ offices: (values.offices || []).map(toOffice) }, { offices }) })}
    >
      {({ locked }) => <OfficeList limit={limit} provinces={provinces} provincesLoading={provincesQuery.isPending} locked={locked} />}
    </ContentCard>
  )
}
