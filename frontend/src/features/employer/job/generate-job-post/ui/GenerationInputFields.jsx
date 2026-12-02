import {
  EMPLOYMENT_TYPE_LABELS,
  POSITION_LEVEL_LABELS,
  WORK_TYPE_LABELS,
} from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { Field, Input, Select, Textarea } from '@/shared/ui/core'
import { getGenerationListFieldError } from '../model/generation'

const toOptions = (labels, empty) => [
  ...(empty ? [{ value: '', label: empty }] : []),
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
]

export function GuidedBriefFields({ draft, onDraftChange }) {
  const update = (field, value) => onDraftChange({ ...draft, [field]: value })
  const listFields = [
    ['responsibilities', m.employer_job_ai_input_responsibilities(), m.employer_job_ai_input_responsibilities_placeholder()],
    ['requirements', m.employer_job_ai_input_requirements(), m.employer_job_ai_input_requirements_placeholder()],
    ['preferred_skills', m.employer_job_ai_input_preferred_skills(), m.employer_job_ai_input_preferred_skills_placeholder()],
    ['benefits', m.employer_job_ai_input_benefits(), m.employer_job_ai_input_benefits_placeholder()],
  ]

  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-2">
      <Field className="md:col-span-2" label={m.employer_job_ai_input_position()} required>
        <Input
          maxLength={120}
          value={draft.position || ''}
          placeholder={m.employer_job_ai_input_position_placeholder()}
          onChange={(event) => update('position', event.target.value)}
        />
      </Field>
      <Field label={m.employer_job_ai_input_position_level()} optional>
        <Select options={toOptions(POSITION_LEVEL_LABELS, m.employer_job_ai_input_choose_if_known())} value={draft.position_level || ''} onChange={(value) => update('position_level', value || undefined)} />
      </Field>
      <Field label={m.employer_job_ai_input_employment_type()} optional>
        <Select options={toOptions(EMPLOYMENT_TYPE_LABELS, m.employer_job_ai_input_choose_if_known())} value={draft.employment_type || ''} onChange={(value) => update('employment_type', value || undefined)} />
      </Field>
      <Field className="md:col-span-2" label={m.employer_job_ai_input_work_types()} optional>
        <Select
          multiple
          options={toOptions(WORK_TYPE_LABELS)}
          value={draft.work_types || []}
          placeholder={m.employer_job_ai_input_work_types_placeholder()}
          onChange={(value) => update('work_types', value)}
        />
      </Field>
      {listFields.map(([field, label, placeholder]) => (
        <Field
          key={field}
          label={m.employer_job_ai_input_list_label({ label })}
          description={m.employer_job_ai_input_list_help()}
          error={getGenerationListFieldError(draft[field]) || undefined}
        >
          <Textarea rows={4} value={draft[field] || ''} placeholder={placeholder} onChange={(event) => update(field, event.target.value)} />
        </Field>
      ))}
      <Field className="md:col-span-2" label={m.employer_job_ai_input_notes()} optional>
        <Textarea
          rows={3}
          maxLength={2000}
          showCount
          value={draft.notes || ''}
          placeholder={m.employer_job_ai_input_notes_placeholder()}
          onChange={(event) => update('notes', event.target.value)}
        />
      </Field>
    </div>
  )
}

export function PastedJdField({ draft, onDraftChange }) {
  return (
    <Field label={m.employer_job_ai_input_source_text()} required description={m.employer_job_ai_input_source_text_extra()}>
      <Textarea
        rows={12}
        maxLength={20000}
        showCount
        value={draft.source_text || ''}
        placeholder={m.employer_job_ai_input_source_text_placeholder()}
        onChange={(event) => onDraftChange({ ...draft, source_text: event.target.value })}
      />
    </Field>
  )
}
