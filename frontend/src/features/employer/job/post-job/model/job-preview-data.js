import {
  EDUCATION_LEVEL_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_YEARS_LABELS,
  formatSalary,
  jobAgeLabel,
  jobGenderLabel,
  jobScheduleDays,
  jobScheduleTime,
  POSITION_LEVEL_LABELS,
  WORK_TYPE_LABELS,
} from '@/entities/job/job'
import { m } from '@/shared/config/i18n'

const PROFICIENCY_LABELS = {
  basic: m.employer_job_preview_proficiency_basic,
  conversational: m.employer_job_preview_proficiency_conversational,
  working: m.employer_job_preview_proficiency_working,
  professional: m.employer_job_preview_proficiency_professional,
  native: m.employer_job_preview_proficiency_native,
}

/** "Thứ 2 - Thứ 6, 08:30 - 17:30" của một khung giờ đang soạn. */
export function previewScheduleLabel(item) {
  return [jobScheduleDays(item), jobScheduleTime(item)].filter(Boolean).join(', ')
}

/** Giá trị form → dữ liệu hiển thị của bản xem trước (tên thay cho ID, nhãn thay cho mã). */
export function buildPreviewData(values, {
  companyName,
  categoryName,
  domainNames = [],
  campaignName,
  provinces = [],
  skills = [],
  languages = [],
  benefitNames = [],
}) {
  const provinceById = new Map(provinces.map((item) => [item.id, item.name]))
  const skillById = new Map(skills.map((item) => [item.id, item.name]))
  const languageById = new Map(languages.map((item) => [item.id, item.name]))
  const workplaceGroups = (values.work_areas || [])
    .filter((area) => area?.province_id)
    .map((area) => ({
      name: provinceById.get(area.province_id) || m.employer_job_preview_work_area_fallback(),
      addresses: (area.workplaces || []).map((item) => item?.address_detail?.trim()).filter(Boolean),
    }))
  return {
    values: {
      ...values,
      application_reasons: (values.application_reasons || []).map((item) => (typeof item === 'object' ? item?.value : item)).filter(Boolean),
    },
    title: values.title?.trim() || m.employer_job_preview_title_fallback(),
    companyName: companyName || m.employer_job_preview_company_fallback(),
    salary: formatSalary(values),
    locationLabel: workplaceGroups.map((item) => item.name).join(', ') || m.employer_job_preview_workplaces(),
    experienceLabel: EXPERIENCE_YEARS_LABELS[values.experience_years] || m.employer_job_preview_experience_fallback(),
    educationLabel: EDUCATION_LEVEL_LABELS[values.education_level],
    positionLabel: POSITION_LEVEL_LABELS[values.position_level],
    employmentLabel: EMPLOYMENT_TYPE_LABELS[values.employment_type],
    workTypeLabel: (values.work_types || (values.work_type ? [values.work_type] : []))
      .map((value) => WORK_TYPE_LABELS[value] || value)
      .join(', '),
    genderLabel: jobGenderLabel(values.gender_requirement),
    age: jobAgeLabel(values),
    categoryName,
    domainNames,
    campaignName,
    benefitNames,
    requiredSkillNames: (values.required_skill_ids || []).map((id) => skillById.get(id)).filter(Boolean),
    preferredSkillNames: (values.preferred_skill_ids || []).map((id) => skillById.get(id)).filter(Boolean),
    languageItems: (values.language_requirements || []).filter((item) => item?.language).map((item) => ({
      name: languageById.get(item.language) || m.employer_job_preview_language_fallback(),
      proficiency: PROFICIENCY_LABELS[item.proficiency_level]?.() || '',
    })),
    workplaceGroups,
  }
}
