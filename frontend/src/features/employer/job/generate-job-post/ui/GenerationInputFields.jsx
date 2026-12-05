import { CheckIcon, ShieldAlertIcon } from 'lucide-react'
import {
  EMPLOYMENT_TYPE_LABELS,
  POSITION_LEVEL_LABELS,
  WORK_TYPE_LABELS,
} from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { Field, Input, Select, Textarea } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { countDraftLines, getGenerationListFieldError } from '../model/generation'

const toOptions = (labels, empty) => [
  ...(empty ? [{ value: '', label: empty }] : []),
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
]

function ListFieldLabel({ text, count }) {
  return (
    <span className="ajg-label-row">
      <span>{text}</span>
      <span
        className={cx(
          'ajg-line-pill',
          count > 10 ? 'ajg-line-pill--over' : count > 0 && 'ajg-line-pill--active',
        )}
      >
        {m.employer_job_ai_line_count({ count })}
      </span>
    </span>
  )
}

export function GuidedBriefFields({ draft, onDraftChange }) {
  const update = (field, value) => onDraftChange({ ...draft, [field]: value })
  const listFields = [
    ['responsibilities', m.employer_job_ai_input_responsibilities(), m.employer_job_ai_input_responsibilities_placeholder()],
    ['requirements', m.employer_job_ai_input_requirements(), m.employer_job_ai_input_requirements_placeholder()],
    ['preferred_skills', m.employer_job_ai_input_preferred_skills(), m.employer_job_ai_input_preferred_skills_placeholder()],
    ['benefits', m.employer_job_ai_input_benefits(), m.employer_job_ai_input_benefits_placeholder()],
  ]

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Panel
        as="div"
        title={m.employer_job_ai_section_role_title()}
        description={m.employer_job_ai_section_role_desc()}
        bodyClassName="grid min-w-0 gap-4 md:grid-cols-2"
      >
        <Field className="md:col-span-2" label={m.employer_job_ai_input_position()} required>
          <Input
            maxLength={120}
            value={draft.position || ''}
            placeholder={m.employer_job_ai_input_position_placeholder()}
            onChange={(event) => update('position', event.target.value)}
          />
        </Field>
        <Field label={m.employer_job_ai_input_position_level()} optional>
          <Select
            options={toOptions(POSITION_LEVEL_LABELS, m.employer_job_ai_input_choose_if_known())}
            value={draft.position_level || ''}
            onChange={(value) => update('position_level', value || undefined)}
          />
        </Field>
        <Field label={m.employer_job_ai_input_employment_type()} optional>
          <Select
            options={toOptions(EMPLOYMENT_TYPE_LABELS, m.employer_job_ai_input_choose_if_known())}
            value={draft.employment_type || ''}
            onChange={(value) => update('employment_type', value || undefined)}
          />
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
      </Panel>

      <Panel
        as="div"
        title={m.employer_job_ai_section_brief_title()}
        description={m.employer_job_ai_section_brief_desc()}
        bodyClassName="grid min-w-0 gap-4 md:grid-cols-2"
      >
        {listFields.map(([field, label, placeholder]) => {
          const count = countDraftLines(draft[field])
          return (
            <Field
              key={field}
              label={<ListFieldLabel text={m.employer_job_ai_input_list_label({ label })} count={count} />}
              description={m.employer_job_ai_input_list_help()}
              error={getGenerationListFieldError(draft[field]) || undefined}
            >
              <Textarea
                rows={4}
                value={draft[field] || ''}
                placeholder={placeholder}
                onChange={(event) => update(field, event.target.value)}
              />
            </Field>
          )
        })}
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
      </Panel>
    </div>
  )
}

export function PastedJdField({ draft, onDraftChange }) {
  return (
    <Panel
      as="div"
      title={m.employer_job_ai_section_jd_title()}
      description={m.employer_job_ai_section_jd_desc()}
    >
      <Field
        label={m.employer_job_ai_input_source_text()}
        required
        description={m.employer_job_ai_input_source_text_extra()}
      >
        <Textarea
          rows={13}
          maxLength={20000}
          showCount
          value={draft.source_text || ''}
          placeholder={m.employer_job_ai_input_source_text_placeholder()}
          onChange={(event) => onDraftChange({ ...draft, source_text: event.target.value })}
        />
      </Field>
    </Panel>
  )
}

export function AiGenerationGuide() {
  const guideItems = [
    m.employer_job_ai_guide_item_1(),
    m.employer_job_ai_guide_item_2(),
    m.employer_job_ai_guide_item_3(),
  ]
  return (
    <aside className="ajg-aside">
      <Panel as="div" title={m.employer_job_ai_guide_title()} bodyClassName="flex flex-col gap-4">
        <ul className="ajg-guide-list">
          {guideItems.map((item) => (
            <li key={item} className="ajg-guide-item">
              <span className="ajg-guide-item__icon" aria-hidden="true">
                <CheckIcon strokeWidth={3} />
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <div className="ajg-privacy">
          <p className="ajg-privacy__title">
            <ShieldAlertIcon aria-hidden="true" />
            {m.employer_job_ai_privacy_title()}
          </p>
          <p className="ajg-privacy__body">{m.employer_job_ai_disclaimer()}</p>
        </div>
      </Panel>
    </aside>
  )
}
