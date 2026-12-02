import { useQuery } from '@tanstack/react-query'
import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { useFieldArray, useWatch } from 'react-hook-form'
import {
  EDUCATION_LEVEL_LABELS,
  EXPERIENCE_YEARS_LABELS,
  getSkills,
  jobGenderOptions,
  jobKeys,
} from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import useDebouncedValue from '@/shared/hooks/use-debounced-value'
import { matchesQuery } from '@/shared/lib/text'
import { message } from '@/shared/lib/toast'
import { Button, Combobox, Field, FormField, IconButton, NumberField, Select } from '@/shared/ui/core'

const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }))
const PROFICIENCY_OPTIONS = [
  { value: '', label: m.employer_job_form_proficiency_placeholder() },
  { value: 'basic', label: m.employer_job_preview_proficiency_basic() },
  { value: 'conversational', label: m.employer_job_preview_proficiency_conversational() },
  { value: 'working', label: m.employer_job_preview_proficiency_working() },
  { value: 'professional', label: m.employer_job_preview_proficiency_professional() },
  { value: 'native', label: m.employer_job_preview_proficiency_native() },
]
const AGE_RULES = { min: { value: 15, message: m.employer_job_form_age_range_error() }, max: { value: 100, message: m.employer_job_form_age_range_error() } }

/**
 * Chọn nhiều kỹ năng: lọc không dấu trong danh mục đã tải, gõ từ 2 ký tự thì tìm thêm trên
 * máy chủ; kỹ năng chưa có thì thêm mới (tạo ở máy chủ rồi chọn theo ID).
 */
function SkillCombobox({ value = [], onChange, skills, disabledIds = [], onCreateSkill, ...props }) {
  const [query, setQuery] = useState('')
  const search = useDebouncedValue(query.trim().replace(/\s+/g, ' '), 300)
  const searchQuery = useQuery({
    queryKey: jobKeys.skillSearch(search),
    queryFn: () => getSkills({ search }),
    enabled: search.length >= 2,
  })
  const byId = new Map([...skills, ...(searchQuery.data || [])].map((item) => [item.id, item]))
  const options = [...byId.values()]
    // Mục đã chọn luôn có trong danh sách để chip giữ đúng tên khi đang gõ lọc.
    .filter((item) => !query.trim() || value.includes(item.id) || matchesQuery(item.name, query))
    .map((item) => ({ value: item.id, label: item.name, disabled: disabledIds.includes(item.id) && !value.includes(item.id) }))

  async function change(next) {
    const created = next.find((item) => typeof item === 'string')
    if (!created) {
      onChange(next)
      return
    }
    try {
      const skill = await onCreateSkill(created)
      onChange([...new Set(next.map((item) => (item === created ? skill.id : item)))])
    } catch {
      message.error(m.employer_job_form_add_skill_failed())
    }
  }

  return (
    <Combobox
      {...props}
      multiple
      creatable
      value={value}
      options={options}
      loading={searchQuery.isFetching}
      onSearch={setQuery}
      onChange={change}
    />
  )
}

function LanguageRequirements({ languages }) {
  const { fields, append, remove } = useFieldArray({ name: 'language_requirements', keyName: 'key' })
  const options = languages.map((item) => ({ value: item.id, label: item.name }))
  return (
    <Field group label={m.employer_job_form_languages()} optional>
      <div className="flex flex-col gap-3">
        {fields.map((field, index) => (
          <div key={field.key} className="grid items-start gap-3 md:grid-cols-[1fr_1fr_auto]">
            <FormField name={`language_requirements.${index}.language`} label={m.employer_job_form_language_n({ index: index + 1 })} rules={{ required: m.employer_job_form_language_required() }}>
              <Combobox options={options} placeholder={m.employer_job_form_language_placeholder()} />
            </FormField>
            <FormField name={`language_requirements.${index}.proficiency_level`} label={m.employer_job_form_proficiency()}>
              <Select options={PROFICIENCY_OPTIONS} />
            </FormField>
            <IconButton danger className="justify-self-end md:mt-6" label={m.employer_job_form_remove_language({ index: index + 1 })} onClick={() => remove(index)}>
              <Trash2Icon aria-hidden />
            </IconButton>
          </div>
        ))}
        <Button size="sm" className="self-start" icon={<PlusIcon aria-hidden />} onClick={() => append({ language: '', proficiency_level: '', sort_order: fields.length })}>
          {m.employer_job_form_add_language()}
        </Button>
      </div>
    </Field>
  )
}

export default function CandidateExpectationFields({ skills, languages, onCreateSkill }) {
  const requiredSkillIds = useWatch({ name: 'required_skill_ids' }) || []
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <FormField name="education_level" label={m.employer_job_form_education()} rules={{ required: m.employer_job_form_education_required() }}>
          <Select options={toOptions(EDUCATION_LEVEL_LABELS)} placeholder={m.employer_job_form_education_placeholder()} />
        </FormField>
        <FormField name="experience_years" label={m.employer_job_form_experience()} rules={{ required: m.employer_job_form_experience_required() }}>
          <Select options={toOptions(EXPERIENCE_YEARS_LABELS)} placeholder={m.employer_job_form_experience_placeholder()} />
        </FormField>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <FormField name="gender_requirement" label={m.employer_job_preview_gender()} optional>
          <Select options={jobGenderOptions()} placeholder={m.employer_job_form_gender_placeholder()} />
        </FormField>
        <FormField name="age_min" label={m.employer_job_form_age_min()} optional rules={AGE_RULES}>
          <NumberField inputMode="numeric" min={15} max={100} placeholder={m.employer_job_form_age_min_placeholder()} />
        </FormField>
        <FormField
          name="age_max"
          label={m.employer_job_form_age_max()}
          optional
          rules={{
            ...AGE_RULES,
            validate: (value, values) => value == null || values.age_min == null || value >= values.age_min || m.employer_job_form_age_max_error(),
          }}
        >
          <NumberField inputMode="numeric" min={15} max={100} placeholder={m.employer_job_form_age_max_placeholder()} />
        </FormField>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <FormField name="required_skill_ids" label={m.employer_job_form_required_skills()} optional>
          <SkillCombobox skills={skills} onCreateSkill={onCreateSkill} placeholder={m.employer_job_form_required_skills_placeholder()} />
        </FormField>
        <FormField name="preferred_skill_ids" label={m.employer_job_form_preferred_skills()} optional>
          <SkillCombobox skills={skills} disabledIds={requiredSkillIds} onCreateSkill={onCreateSkill} placeholder={m.employer_job_form_preferred_skills_placeholder()} />
        </FormField>
      </div>
      <LanguageRequirements languages={languages} />
    </div>
  )
}
