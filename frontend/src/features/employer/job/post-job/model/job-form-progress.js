import { m } from '@/shared/config/i18n'

const hasText = (value) => String(value || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0

function salaryIsComplete(values) {
  if (values.salary_type === 'negotiable') return true
  if (values.salary_type === 'range') return values.salary_min != null || values.salary_max != null
  if (values.salary_type === 'up_to') return values.salary_max != null
  return values.salary_min != null
}

/** Mỗi phần của form: các mục cần điền và bao nhiêu mục đã xong (mục lục tiến độ). */
export function getJobFormProgress(values = {}) {
  const primaryCategory = values.category_assignments?.[0]?.category
  const workplaces = (values.work_areas || []).flatMap((area) => area.workplaces || [])
  const groups = [
    {
      key: 'general',
      label: m.employer_job_progress_general(),
      items: [
        { label: m.employer_job_progress_title(), done: hasText(values.title), errorFields: ['title'] },
        { label: m.employer_job_progress_category(), done: Boolean(primaryCategory), errorFields: ['category_assignments'] },
        { label: m.employer_job_progress_level(), done: Boolean(values.position_level), errorFields: ['position_level'] },
        { label: m.employer_job_progress_employment_type(), done: Boolean(values.employment_type), errorFields: ['employment_type'] },
        { label: m.employer_job_progress_work_type(), done: Boolean(values.work_types?.length), errorFields: ['work_types'] },
        { label: m.employer_job_progress_salary(), done: salaryIsComplete(values), errorFields: ['salary_type', 'salary_min', 'salary_max'] },
      ],
    },
    {
      key: 'description',
      label: m.employer_job_progress_description_group(),
      items: [
        { label: m.employer_job_progress_description_group(), done: hasText(values.description), errorFields: ['description'] },
        { label: m.employer_job_progress_requirements(), done: hasText(values.requirements), errorFields: ['requirements'] },
        { label: m.employer_job_progress_benefits(), done: hasText(values.benefits), errorFields: ['benefits'] },
        { label: m.employer_job_progress_workplaces(), done: workplaces.some((item) => Boolean(item.location)), errorFields: ['work_areas'] },
      ],
    },
    {
      key: 'expectations',
      label: m.employer_job_progress_expectations(),
      items: [
        { label: m.employer_job_progress_education(), done: Boolean(values.education_level), errorFields: ['education_level'] },
        { label: m.employer_job_progress_experience(), done: Boolean(values.experience_years), errorFields: ['experience_years'] },
        { label: m.employer_job_progress_age(), done: values.age_min != null && values.age_max != null, errorFields: ['age_min', 'age_max'] },
        { label: m.employer_job_progress_languages(), done: Boolean(values.language_requirements?.some((item) => item.language)), errorFields: ['language_requirements'] },
      ],
    },
    {
      key: 'application',
      label: m.employer_job_progress_application(),
      items: [
        { label: m.employer_job_progress_deadline(), done: Boolean(values.deadline), errorFields: ['deadline'] },
        { label: m.employer_job_progress_vacancies(), done: Number(values.number_of_vacancies) > 0, errorFields: ['number_of_vacancies'] },
        { label: m.employer_job_progress_recipient(), done: hasText(values.application_contact?.recipient_name), errorFields: ['application_contact.recipient_name'] },
        { label: m.employer_job_progress_phone(), done: hasText(values.application_contact?.phone), errorFields: ['application_contact.phone'] },
        { label: m.employer_job_progress_emails(), done: Boolean(values.application_contact?.emails?.length), errorFields: ['application_contact.emails'] },
      ],
    },
  ]

  return groups.map((group) => ({
    ...group,
    completed: group.items.filter((item) => item.done).length,
    total: group.items.length,
  }))
}
