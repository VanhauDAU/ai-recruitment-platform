import { ChevronRightIcon } from 'lucide-react'
import { useMemo } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import {
  buildCategoryTree,
  categoryPath,
  EMPLOYMENT_TYPE_LABELS,
  JobCategoryTreePicker,
  POSITION_LEVEL_LABELS,
  SALARY_CURRENCY_OPTIONS,
  WORK_TYPE_LABELS,
} from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { Badge, Checkbox, Combobox, FormField, Input, NumberField, Select } from '@/shared/ui/core'
import { capitalizeTitleWords } from '../model/job-form-values'

const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }))
const CREATE_EMPLOYMENT_TYPES = ['full_time', 'part_time', 'seasonal', 'work_from_home', 'internship', 'other']
const INCOME_LABEL_OPTIONS = [
  { value: 'income', label: m.employer_job_form_income() },
  { value: 'income_at_kpi', label: m.employer_job_form_income_at_kpi() },
]
const PATH_LABELS = [m.employer_job_form_path_group(), m.employer_job_form_path_occupation(), m.employer_job_form_path_specialization()]

/** Đường đi của chuyên môn đã chọn: nơi ứng viên tìm thấy tin. */
function SpecializationPath({ categories }) {
  const value = useWatch({ name: 'category_assignments.0.category' })
  const tree = useMemo(() => buildCategoryTree(categories), [categories])
  const path = value ? categoryPath(tree, value) : []
  if (!path.length) return null
  return (
    <div className="rounded-lg bg-brand-soft px-3 py-2.5">
      <p className="m-0 text-xs text-fg-muted">{m.employer_job_form_path_hint()}</p>
      <ol className="m-0 mt-1.5 flex list-none flex-wrap items-center gap-1.5 p-0">
        {path.map((node, index) => (
          <li key={node.id} className="flex min-w-0 items-center gap-1.5">
            {index > 0 && <ChevronRightIcon aria-hidden className="text-fg-faint" />}
            <span className="text-[11px] text-fg-subtle">{PATH_LABELS[Math.min(index, PATH_LABELS.length - 1)]}</span>
            <Badge tone={index === path.length - 1 ? 'brand' : 'neutral'}>{node.name}</Badge>
          </li>
        ))}
      </ol>
    </div>
  )
}

function SalaryFields() {
  const { setValue, trigger } = useFormContext()
  const [salaryType, incomeType, currency = 'VND'] = useWatch({ name: ['salary_type', 'income_display_type', 'currency'] })
  const showsMinimum = ['range', 'fixed', 'from'].includes(salaryType)
  const showsMaximum = ['range', 'up_to'].includes(salaryType)
  const step = currency === 'VND' ? 1_000_000 : 100
  const minimumLabel = salaryType === 'fixed'
    ? m.employer_job_form_salary_fixed()
    : incomeType === 'income_at_kpi' ? m.employer_job_form_salary_from_income() : m.employer_job_form_salary_from()

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <FormField name="income_display_type">
          <Select size="sm" className="w-56" aria-label={m.employer_job_form_income_display_aria()} options={INCOME_LABEL_OPTIONS} />
        </FormField>
        <FormField name="currency">
          <Select size="sm" className="w-28" aria-label={m.employer_job_form_currency_aria()} options={SALARY_CURRENCY_OPTIONS} />
        </FormField>
        <Checkbox
          checked={salaryType === 'negotiable'}
          onChange={(checked) => {
            setValue('salary_type', checked ? 'negotiable' : 'range', { shouldDirty: true })
            if (checked) {
              setValue('salary_min', null, { shouldDirty: true })
              setValue('salary_max', null, { shouldDirty: true })
            }
          }}
        >
          {m.employer_job_form_negotiable()}
        </Checkbox>
      </div>
      {salaryType !== 'negotiable' && (
        <div className="grid gap-4 sm:grid-cols-2">
          {showsMinimum && (
            <FormField
              name="salary_min"
              label={minimumLabel}
              rules={{
                required: salaryType === 'range' ? false : m.employer_job_form_salary_required(),
                onChange: () => showsMaximum && trigger('salary_max'),
              }}
            >
              <NumberField inputMode="numeric" min={0} step={step} suffix={currency} placeholder={currency === 'VND' ? '10.000.000' : '1,000'} />
            </FormField>
          )}
          {showsMaximum && (
            <FormField
              name="salary_max"
              label={m.employer_job_form_salary_to()}
              rules={{
                validate: (value, values) => {
                  const minimum = values.salary_min
                  if (values.salary_type === 'up_to' && value == null) return m.employer_job_form_salary_max_required()
                  if (values.salary_type !== 'range') return true
                  if (minimum == null && value == null) return m.employer_job_form_salary_any_required()
                  if (value != null && minimum != null && value < minimum) return m.employer_job_form_salary_max_too_low()
                  return true
                },
              }}
            >
              <NumberField inputMode="numeric" min={0} step={step} suffix={currency} placeholder={currency === 'VND' ? '30.000.000' : '2,000'} />
            </FormField>
          )}
        </div>
      )}
    </div>
  )
}

export default function JobGeneralFields({ categories }) {
  const domainOptions = categories
    .filter((item) => item.category_type === 'domain')
    .map((item) => ({ value: item.id, label: item.name }))

  return (
    <div className="flex flex-col gap-4">
      <FormField
        name="title"
        label={m.employer_job_progress_title()}
        required
        rules={{ validate: (value) => Boolean(String(value || '').trim()) || m.employer_job_form_title_required() }}
      >
        {(field) => (
          <Input
            ref={field.ref}
            name={field.name}
            value={field.value ?? ''}
            maxLength={255}
            placeholder={m.employer_job_form_title_placeholder()}
            onBlur={field.onBlur}
            onChange={(event) => field.onChange(capitalizeTitleWords(event.target.value))}
          />
        )}
      </FormField>
      <div className="flex flex-col gap-2">
        <FormField
          name="category_assignments.0.category"
          label={m.employer_job_progress_category()}
          rules={{ required: m.employer_job_form_category_required() }}
        >
          <JobCategoryTreePicker multiple={false} categories={categories} placeholder={m.employer_job_form_category_placeholder()} />
        </FormField>
        <SpecializationPath categories={categories} />
      </div>
      <FormField name="domain_category_ids" label={m.employer_job_form_domains()} optional>
        <Combobox multiple options={domainOptions} placeholder={m.employer_job_form_domains_placeholder()} />
      </FormField>
      <FormField name="position_level" label={m.employer_job_progress_level()} rules={{ required: m.employer_job_form_level_required() }}>
        <Select options={toOptions(POSITION_LEVEL_LABELS)} placeholder={m.employer_job_form_level_placeholder()} />
      </FormField>
      <div className="grid gap-4 md:grid-cols-2">
        <FormField name="employment_type" label={m.employer_job_progress_employment_type()} rules={{ required: m.employer_job_form_employment_type_required() }}>
          <Select
            options={CREATE_EMPLOYMENT_TYPES.map((value) => ({ value, label: EMPLOYMENT_TYPE_LABELS[value] }))}
            placeholder={m.employer_job_form_employment_type_placeholder()}
          />
        </FormField>
        <FormField
          name="work_types"
          label={m.employer_job_progress_work_type()}
          required
          rules={{ validate: (value) => Boolean(value?.length) || m.employer_job_form_work_types_required() }}
        >
          <Select multiple options={toOptions(WORK_TYPE_LABELS)} placeholder={m.employer_job_form_work_types_placeholder()} />
        </FormField>
      </div>
      <SalaryFields />
    </div>
  )
}
