import { m } from '@/shared/config/i18n'

// Bốn phần của form tin; thứ tự là thứ tự trên trang và trong mục lục.
export const JOB_FORM_SECTIONS = [
  { key: 'general', title: m.employer_job_progress_general },
  { key: 'description', title: m.employer_job_progress_description_group },
  { key: 'expectations', title: m.employer_job_progress_expectations },
  { key: 'application', title: m.employer_job_progress_application },
]

const SECTION_BY_FIELD = {
  title: 'general',
  category_assignments: 'general',
  domain_category_ids: 'general',
  position_level: 'general',
  employment_type: 'general',
  work_types: 'general',
  salary_type: 'general',
  salary_min: 'general',
  salary_max: 'general',
  income_display_type: 'general',
  currency: 'general',
  description: 'description',
  requirements: 'description',
  benefits: 'description',
  application_reasons: 'description',
  benefit_ids: 'description',
  work_areas: 'description',
  job_locations: 'description',
  work_schedules: 'description',
  work_schedule_note: 'description',
  education_level: 'expectations',
  experience_years: 'expectations',
  gender_requirement: 'expectations',
  age_min: 'expectations',
  age_max: 'expectations',
  required_skill_ids: 'expectations',
  preferred_skill_ids: 'expectations',
  job_skills: 'expectations',
  language_requirements: 'expectations',
  deadline: 'application',
  number_of_vacancies: 'application',
  campaign: 'application',
  application_contact: 'application',
  auto_reject_stale_applications: 'application',
  auto_reject_after_days: 'application',
  auto_rejection_email_body: 'application',
  responsibility_accepted: 'application',
}

/** Section chứa một trường (theo tên gốc của đường dẫn `a.0.b`). */
export function sectionOfField(name) {
  return SECTION_BY_FIELD[String(name).split('.')[0]]
}

/** Đường dẫn của mọi trường đang lỗi trong `formState.errors` (lồng theo mảng/object). */
export function errorFieldNames(errors, prefix = '') {
  if (!errors || typeof errors !== 'object') return []
  if (typeof errors.message === 'string' || errors.type) return prefix ? [prefix] : []
  return Object.entries(errors).flatMap(([key, value]) => (
    key === 'root' || key === 'ref' ? [] : errorFieldNames(value, prefix ? `${prefix}.${key}` : key)
  ))
}

/** Lỗi đầu tiên theo thứ tự section trên trang, để cuộn tới và báo cho người dùng. */
export function firstError(errors) {
  const names = errorFieldNames(errors)
  const order = JOB_FORM_SECTIONS.map((section) => section.key)
  const name = names.sort((left, right) => order.indexOf(sectionOfField(left)) - order.indexOf(sectionOfField(right)))[0]
  if (!name) return null
  const message = name.split('.').reduce((node, key) => node?.[key], errors)?.message
  return { name, section: sectionOfField(name), message }
}
