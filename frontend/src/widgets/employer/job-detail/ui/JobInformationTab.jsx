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
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { Badge, DescriptionList } from '@/shared/ui/core'
import RichContent from '@/shared/ui/rich-text/RichContent'

const hasText = (html) => Boolean((html || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim())
const notUpdated = () => <span className="text-fg-faint">{m.employer_job_detail_not_updated()}</span>

function Badges({ items, tone }) {
  return <span className="flex flex-wrap gap-1.5">{items.map((item) => <Badge key={item} tone={tone}>{item}</Badge>)}</span>
}

function Lines({ items }) {
  return <span className="flex flex-col gap-1">{items.map((item) => <span key={item}>{item}</span>)}</span>
}

function scheduleLabel(item) {
  if (!item.weekday_from || !item.weekday_to) return item.note || ''
  return [jobScheduleDays(item), jobScheduleTime(item), item.note].filter(Boolean).join(' · ')
}

/** Nội dung tin như ứng viên đọc: điều kiện, mô tả và thông tin nhận hồ sơ. */
export default function JobInformationTab({ job }) {
  const wide = useMediaQuery('(min-width: 1024px)')
  const workTypes = (job.work_types?.length ? job.work_types : [job.work_type]).filter(Boolean)
  const skills = job.job_skills || []
  const contact = job.application_contact || {}
  const facts = [
    { key: 'salary', label: m.employer_job_detail_salary(), value: formatSalary(job) },
    { key: 'experience', label: m.employer_job_detail_experience(), value: EXPERIENCE_YEARS_LABELS[job.experience_years] },
    { key: 'level', label: m.employer_job_detail_level(), value: POSITION_LEVEL_LABELS[job.position_level] },
    { key: 'education', label: m.employer_job_detail_education(), value: EDUCATION_LEVEL_LABELS[job.education_level] },
    { key: 'vacancies', label: m.employer_job_detail_vacancies(), value: job.number_of_vacancies ? m.employer_job_preview_vacancy_count({ count: Number(job.number_of_vacancies) }) : null },
    { key: 'employment', label: m.employer_job_detail_employment_type(), value: EMPLOYMENT_TYPE_LABELS[job.employment_type] },
    { key: 'work-type', label: m.employer_job_detail_work_type(), value: workTypes.map((item) => WORK_TYPE_LABELS[item] || item).join(', ') },
    {
      key: 'gender-age',
      label: m.employer_job_detail_gender_age(),
      value: `${jobGenderLabel(job.gender_requirement) || jobGenderLabel('any')} · ${jobAgeLabel(job) || m.employer_job_detail_age_any()}`,
    },
  ].map((item) => ({ ...item, value: item.value || notUpdated() }))
  const sections = [
    { key: 'description', title: m.employer_job_detail_description(), html: job.description },
    { key: 'requirements', title: m.employer_job_detail_requirements(), html: job.requirements },
    { key: 'benefits', title: m.employer_job_detail_benefits(), html: job.benefits },
  ]
  const locations = (job.job_locations || []).map((item) => [item.address_detail, item.location_name, item.province_name].filter(Boolean).join(', '))
  const schedules = [...(job.work_schedules || []).map(scheduleLabel), job.work_schedule_note].filter(Boolean)
  const details = [
    { key: 'specialization', label: m.employer_job_detail_specialization(), tone: 'brand', items: (job.category_assignments || []).map((item) => item.category_name).filter(Boolean) },
    { key: 'required', label: m.employer_job_detail_required_skills(), tone: 'brand', items: skills.filter((item) => item.importance === 'required').map((item) => item.skill_name) },
    { key: 'preferred', label: m.employer_job_detail_preferred_skills(), items: skills.filter((item) => item.importance === 'preferred').map((item) => item.skill_name) },
    { key: 'languages', label: m.employer_job_detail_languages(), items: (job.language_requirements || []).map((item) => [item.language_name, item.proficiency_label].filter(Boolean).join(' · ')) },
    { key: 'perks', label: m.employer_job_detail_extra_benefits(), items: (job.job_benefits || []).map((item) => item.benefit_name) },
    { key: 'locations', label: m.employer_job_detail_location_time(), lines: true, items: [...locations, ...schedules] },
    {
      key: 'recipient',
      label: m.employer_job_detail_recipient(),
      lines: true,
      items: [contact.recipient_name, contact.phone, ...(contact.emails || []).map((item) => item.email)].filter(Boolean),
    },
  ]
    .filter((item) => item.items.length)
    .map(({ items, lines, tone, ...item }) => ({ ...item, value: lines ? <Lines items={items} /> : <Badges tone={tone} items={items} /> }))

  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-6">
        <DescriptionList columns={wide ? 4 : 2} items={facts} />
        {sections.map((section) => (
          <section key={section.key} className="border-t border-line pt-5">
            <h3 className="m-0 mb-2 text-base font-semibold">{section.title}</h3>
            {hasText(section.html)
              ? <RichContent html={section.html} />
              : <p className="m-0 text-sm text-fg-faint">{m.employer_job_detail_not_updated_period()}</p>}
          </section>
        ))}
        {job.application_reasons?.length > 0 && (
          <section className="border-t border-line pt-5">
            <h3 className="m-0 mb-2 text-base font-semibold">{m.employer_job_detail_reasons()}</h3>
            <ul className="m-0 list-disc space-y-1 pl-5 text-sm">
              {job.application_reasons.map((reason) => <li key={reason}>{reason}</li>)}
            </ul>
          </section>
        )}
      </div>
      <aside className="min-w-0 border-line max-xl:border-t max-xl:pt-5 xl:border-l xl:pl-6">
        <DescriptionList items={details} />
      </aside>
    </div>
  )
}
