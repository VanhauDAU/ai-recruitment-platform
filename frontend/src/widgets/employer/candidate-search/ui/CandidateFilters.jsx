import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { educationLevelLabel, languageLabel, languageLevelLabel, positionLevelLabel } from '@/entities/application/job-fit'
import { getJobCategories } from '@/entities/job/job'
import { getProvinces } from '@/entities/system/location'
import { m } from '@/shared/config/i18n'
import { Combobox, Field, Input, NumberField, Select } from '@/shared/ui/core'

const LANGUAGES = ['en', 'ja', 'ko', 'zh', 'fr']
const LANGUAGE_LEVELS = ['basic', 'conversational', 'working', 'professional', 'native']
const POSITION_LEVELS = ['intern', 'employee', 'team_lead', 'supervisor', 'manager', 'branch_manager', 'vice_director', 'director']
const EDUCATION_LEVELS = ['high_school', 'intermediate', 'college', 'university', 'postgraduate']
const CATALOG_STALE = 10 * 60 * 1000
const MAX_KEYWORDS = 10

function KeywordTags({ value, onChange, ...props }) {
  return (
    <Combobox
      multiple
      creatable
      value={value}
      onChange={(next) => onChange(next.slice(0, MAX_KEYWORDS))}
      options={[]}
      placeholder={m.employer_workspace_search_tags_placeholder()}
      {...props}
    />
  )
}

/**
 * Các trường lọc của Tìm CV (ngoài ô từ khóa trên thanh công cụ); `value`/`onChange` là bản
 * nháp, nút "Tìm CV" mới áp dụng.
 */
export default function CandidateFilters({ value, onChange }) {
  const id = useId()
  const set = (key) => (next) => onChange({ ...value, [key]: next })
  const setText = (key) => (event) => onChange({ ...value, [key]: event.target.value })
  const provincesQuery = useQuery({ queryKey: ['locations', 'provinces'], queryFn: getProvinces, staleTime: CATALOG_STALE })
  const categoriesQuery = useQuery({
    queryKey: ['job-categories', 'occupation-groups'],
    queryFn: () => getJobCategories(),
    staleTime: CATALOG_STALE,
    select: (items) => items
      .filter((item) => item.category_type === 'occupation_group')
      .map((item) => ({ value: item.id, label: item.name })),
  })
  const any = { value: '', label: m.employer_workspace_search_any() }
  const yearsInvalid = value.min_years != null && value.max_years != null && value.max_years < value.min_years

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3.5" aria-labelledby={`${id}-keywords`}>
        <h3 id={`${id}-keywords`} className="m-0 text-[13px] font-semibold text-fg-subtle">{m.employer_workspace_search_group_keywords()}</h3>
        <Field label={m.employer_workspace_search_all_keywords()} description={m.employer_workspace_search_all_keywords_hint()}>
          <KeywordTags value={value.all_keywords} onChange={set('all_keywords')} />
        </Field>
        <Field label={m.employer_workspace_search_any_keywords()} description={m.employer_workspace_search_any_keywords_hint()}>
          <KeywordTags value={value.any_keywords} onChange={set('any_keywords')} />
        </Field>
        <Field label={m.employer_workspace_search_none_keywords()} description={m.employer_workspace_search_none_keywords_hint()}>
          <KeywordTags value={value.none_keywords} onChange={set('none_keywords')} />
        </Field>
      </section>

      <section className="flex flex-col gap-3.5 border-t border-line pt-4" aria-labelledby={`${id}-profile`}>
        <h3 id={`${id}-profile`} className="m-0 text-[13px] font-semibold text-fg-subtle">{m.employer_workspace_search_group_profile()}</h3>
        <Field label={m.employer_workspace_search_province()} description={m.employer_workspace_search_province_hint()}>
          <Combobox
            loading={provincesQuery.isPending}
            value={value.province ?? ''}
            onChange={set('province')}
            placeholder={m.employer_workspace_search_all_provinces()}
            options={(provincesQuery.data || []).map((item) => ({ value: item.id, label: item.name }))}
          />
        </Field>
        <Field label={m.employer_workspace_search_category()} description={m.employer_workspace_search_category_hint()}>
          <Combobox
            loading={categoriesQuery.isPending}
            value={value.category ?? ''}
            onChange={set('category')}
            placeholder={m.employer_workspace_search_all_categories()}
            options={categoriesQuery.data || []}
          />
        </Field>
        <Field label={m.employer_workspace_search_language()}>
          <div className="grid grid-cols-2 gap-2">
            <Select
              value={value.language ?? ''}
              onChange={(next) => onChange({ ...value, language: next, language_level: next ? value.language_level : undefined })}
              options={[any, ...LANGUAGES.map((code) => ({ value: code, label: languageLabel(code) }))]}
            />
            <Select
              aria-label={m.employer_workspace_search_language_level()}
              disabled={!value.language}
              value={value.language_level ?? ''}
              onChange={set('language_level')}
              placeholder={m.employer_workspace_search_language_level()}
              options={[
                { value: '', label: m.employer_workspace_search_language_level() },
                ...LANGUAGE_LEVELS.map((level) => ({
                  value: level,
                  label: m.employer_workspace_search_at_least({ level: languageLevelLabel(level) }),
                })),
              ]}
            />
          </div>
        </Field>
        <Field label={m.employer_workspace_search_years()} description={m.employer_workspace_search_years_hint()}>
          <div className="grid grid-cols-2 gap-2">
            <NumberField min={0} max={50} value={value.min_years} onChange={set('min_years')} placeholder={m.employer_workspace_search_from()} />
            <NumberField
              aria-label={m.employer_workspace_search_years_to()}
              min={0}
              max={50}
              value={value.max_years}
              onChange={set('max_years')}
              placeholder={m.employer_workspace_search_to()}
              invalid={yearsInvalid}
            />
          </div>
        </Field>
        <Field label={m.employer_workspace_search_position_level()}>
          <Select
            value={value.position_level ?? ''}
            onChange={set('position_level')}
            options={[any, ...POSITION_LEVELS.map((level) => ({ value: level, label: positionLevelLabel(level) }))]}
          />
        </Field>
        <Field label={m.employer_workspace_search_education()}>
          <Select
            value={value.education ?? ''}
            onChange={set('education')}
            options={[any, ...EDUCATION_LEVELS.map((level) => ({
              value: level,
              label: m.employer_workspace_search_min_education({ level: educationLevelLabel(level) }),
            }))]}
          />
        </Field>
        <Field label={m.employer_workspace_search_title_label()} description={m.employer_workspace_search_title_hint()}>
          <Input value={value.title} onChange={setText('title')} onClear={() => set('title')('')} placeholder={m.employer_workspace_search_title_placeholder()} />
        </Field>
        <Field label={m.employer_workspace_search_school()}>
          <Input value={value.school} onChange={setText('school')} onClear={() => set('school')('')} placeholder={m.employer_workspace_search_school_placeholder()} />
        </Field>
      </section>
    </div>
  )
}
