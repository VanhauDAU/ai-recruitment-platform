import { ChevronDownIcon, ChevronUpIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { Button, CountBadge, Field, FormField, IconButton, Input } from '@/shared/ui/core'
import RichTextEditor from '@/shared/ui/rich-text/RichTextEditor'
import JobLocationFields from './JobLocationFields'
import JobScheduleFields from './JobScheduleFields'

const MAX_REASONS = 3
const hasContent = (message) => (value) => (
  Boolean(String(value || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim()) || message
)
const RICH_FIELDS = [
  { name: 'description', label: m.employer_job_preview_description, required: m.employer_job_form_description_required, placeholder: m.employer_job_form_description_placeholder },
  { name: 'requirements', label: m.employer_job_preview_requirements, required: m.employer_job_form_requirements_required, placeholder: m.employer_job_form_requirements_placeholder },
  { name: 'benefits', label: m.employer_job_preview_benefits, required: m.employer_job_form_benefits_required, placeholder: m.employer_job_form_benefits_placeholder },
]

function ApplicationReasons() {
  const { fields, append, remove } = useFieldArray({ name: 'application_reasons' })
  return (
    <Field group label={m.employer_job_form_reasons_title()} description={m.employer_job_form_reasons_hint()} optional>
      <div className="flex flex-col gap-2">
        {fields.map((field, index) => (
          <div key={field.id} className="flex items-start gap-2">
            <FormField
              name={`application_reasons.${index}.value`}
              className="min-w-0 flex-1"
              rules={{
                validate: (value) => Boolean(String(value || '').trim()) || m.employer_job_form_reason_required(),
                maxLength: { value: 160, message: m.employer_job_form_reason_too_long() },
              }}
            >
              <Input maxLength={160} aria-label={m.employer_job_form_reason_n({ index: index + 1 })} placeholder={m.employer_job_form_reason_n({ index: index + 1 })} />
            </FormField>
            <IconButton danger label={m.employer_job_form_remove_reason({ index: index + 1 })} onClick={() => remove(index)}>
              <Trash2Icon aria-hidden />
            </IconButton>
          </div>
        ))}
        <Button className="self-start" icon={<PlusIcon aria-hidden />} disabled={fields.length >= MAX_REASONS} onClick={() => append({ value: '' })}>
          {m.employer_job_form_add_reason({ count: fields.length })}
        </Button>
      </div>
    </Field>
  )
}

function BenefitPicker({ benefits }) {
  const { setValue } = useFormContext()
  const selected = useWatch({ name: 'benefit_ids' }) || []
  const [open, setOpen] = useState(selected.length > 0)
  const groups = [
    { key: 'allowance', label: m.employer_job_form_benefit_allowance() },
    { key: 'equipment', label: m.employer_job_form_benefit_equipment() },
    { key: 'welfare', label: m.employer_job_form_benefit_welfare() },
  ]
    .map((group) => ({ ...group, options: benefits.filter((item) => item.category === group.key) }))
    .filter((group) => group.options.length)
  const toggle = (id) => setValue(
    'benefit_ids',
    selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id],
    { shouldDirty: true },
  )

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="m-0 text-sm font-semibold">{m.employer_job_form_extra_benefits()}</p>
          <p className="m-0 mt-0.5 text-sm text-fg-muted">
            {m.employer_job_form_extra_benefits_hint()} <strong className="text-fg">{m.employer_job_form_extra_benefits_highlight()}</strong>
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={open}
          iconRight={open ? <ChevronUpIcon aria-hidden /> : <ChevronDownIcon aria-hidden />}
          onClick={() => setOpen((current) => !current)}
        >
          {open ? m.employer_job_form_collapse() : m.employer_job_form_add_info()}
          <CountBadge count={selected.length} />
        </Button>
      </div>
      {open && groups.map((group) => (
        <div key={group.key} role="group" aria-label={group.label} className="grid gap-2 border-t border-line pt-3 sm:grid-cols-[160px_minmax(0,1fr)]">
          <p className="m-0 text-sm font-medium text-fg-muted">{group.label}</p>
          <div className="flex flex-wrap gap-2">
            {group.options.map((option) => {
              const active = selected.includes(option.id)
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggle(option.id)}
                  className={cx(
                    'rounded-full border px-3 py-1 text-sm transition-colors',
                    active ? 'border-brand-strong bg-brand-soft text-brand-strong' : 'border-line bg-subtle text-fg-muted hover:border-brand-strong',
                  )}
                >
                  {option.name}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

export default function JobDescriptionFields({ provinces, benefits }) {
  return (
    <div className="flex flex-col gap-5">
      {RICH_FIELDS.map((item) => (
        <FormField key={item.name} name={item.name} label={item.label()} required rules={{ validate: hasContent(item.required()) }}>
          {(field) => (
            <RichTextEditor
              value={field.value || ''}
              onChange={field.onChange}
              error={Boolean(field.fieldState.error)}
              minHeight={230}
              placeholder={item.placeholder()}
            />
          )}
        </FormField>
      ))}
      <ApplicationReasons />
      <BenefitPicker benefits={benefits} />
      <JobLocationFields provinces={provinces} />
      <JobScheduleFields />
    </div>
  )
}
