import { BookOpenIcon, CalendarIcon, ClipboardListIcon, ClockIcon, MapPinIcon, ShieldCheckIcon, UserIcon, UsersIcon, WalletIcon } from 'lucide-react'
import { formatDeadline } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { formatDate } from '@/shared/lib/format'
import { parseDateKey } from '@/shared/ui/core'
import { previewScheduleLabel } from '../../model/job-preview-data'
import { Chip, CompanyMark, Metric, RichPreviewText, SectionTitle } from './preview-parts'

// Tin như ứng viên thấy ở trang chi tiết.
function RequirementTags({ data, compact = false }) {
  const tags = [
    data.educationLabel,
    data.positionLabel,
    data.genderLabel,
    data.age,
    ...data.requiredSkillNames,
    ...data.preferredSkillNames,
  ].filter(Boolean)
  if (!tags.length) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.slice(0, compact ? 5 : tags.length).map((tag, index) => (
        <Chip key={`${tag}-${index}`} primary={index < 2}>{tag}</Chip>
      ))}
      {compact && tags.length > 5 && <Chip>+{tags.length - 5}</Chip>}
    </div>
  )
}

function LanguageList({ items, compact = false }) {
  if (!items.length) return null
  return (
    <ul className={compact ? 'space-y-1' : 'space-y-2'}>
      {items.map((item, index) => (
        <li key={`${item.name}-${index}`} className={`rounded-lg bg-slate-50 text-slate-600 ${compact ? 'px-2 py-1.5 text-[10px]' : 'p-3 text-sm'}`}>
          <strong className="text-slate-700">{item.name}</strong>{item.proficiency ? ` — ${item.proficiency}` : ''}
        </li>
      ))}
    </ul>
  )
}

function WorkplaceList({ groups, compact = false }) {
  if (!groups.length) return <p className="text-[10px] italic text-slate-400">{m.employer_job_preview_workplace_placeholder()}</p>
  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-3'}>
      {groups.map((group) => (
        <div key={group.name} className={`rounded-lg bg-slate-50 ${compact ? 'p-2' : 'p-3'}`}>
          <p className={`font-bold text-slate-700 ${compact ? 'text-[10px]' : 'text-sm'}`}><MapPinIcon className="mr-1 text-[var(--brand-primary)]" />{group.name}</p>
          {group.addresses.length > 0 && (
            <ul className={`mt-1 list-disc pl-5 text-slate-500 ${compact ? 'text-[9px] leading-4' : 'text-sm leading-6'}`}>
              {group.addresses.map((address, index) => <li key={`${address}-${index}`}>{address}</li>)}
            </ul>
          )}
        </div>
      ))}
    </div>
  )
}

function ScheduleList({ schedules, note, compact = false }) {
  const rows = schedules.map(previewScheduleLabel).filter(Boolean)
  if (!rows.length && !note) return <p className="text-[10px] italic text-slate-400">{m.employer_job_preview_schedule_placeholder()}</p>
  return (
    <div className={`text-slate-600 ${compact ? 'text-[10px] leading-4' : 'text-sm leading-6'}`}>
      {rows.length > 0 && <ul className="list-disc pl-5">{rows.map((row) => <li key={row}>{row}</li>)}</ul>}
      {note && <p className={rows.length ? 'mt-1' : ''}>{note}</p>}
    </div>
  )
}

function DetailContent({ data, compact = false }) {
  const sections = [
    { title: m.employer_job_preview_description(), html: data.values.description, placeholder: m.employer_job_preview_description_placeholder() },
    { title: m.employer_job_preview_requirements(), html: data.values.requirements, placeholder: m.employer_job_preview_requirements_placeholder() },
    { title: m.employer_job_preview_benefits(), html: data.values.benefits, placeholder: m.employer_job_preview_benefits_placeholder() },
  ]
  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      <RequirementTags data={data} compact={compact} />
      {(data.values.application_reasons || []).length > 0 && (
        <section>
          <SectionTitle compact={compact}>{m.employer_job_preview_why_apply()}</SectionTitle>
          <ul className="mt-2 space-y-1 text-slate-600">
            {data.values.application_reasons.map((reason, index) => (
              <li key={`${reason}-${index}`} className={compact ? 'text-[10px]' : 'text-sm'}>✓ {reason}</li>
            ))}
          </ul>
        </section>
      )}
      {data.benefitNames.length > 0 && (
        <div className="flex flex-wrap gap-1.5">{data.benefitNames.map((name) => <Chip key={name}>{name}</Chip>)}</div>
      )}
      {sections.map((section) => (
        <section key={section.title}>
          <SectionTitle compact={compact}>{section.title}</SectionTitle>
          <div className={compact ? 'relative mt-2' : 'mt-3'}>
            <RichPreviewText html={section.html} compact={compact} placeholder={section.placeholder} />
            {compact && section.html && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-white to-transparent" />}
          </div>
        </section>
      ))}
      {data.languageItems.length > 0 && (
        <section>
          <SectionTitle compact={compact}>{m.employer_job_preview_language_requirements()}</SectionTitle>
          <div className="mt-2"><LanguageList items={data.languageItems} compact={compact} /></div>
        </section>
      )}
      <section>
        <SectionTitle compact={compact}>{m.employer_job_preview_workplaces()}</SectionTitle>
        <div className="mt-2"><WorkplaceList groups={data.workplaceGroups} compact={compact} /></div>
      </section>
      <section>
        <SectionTitle compact={compact}>{m.employer_job_preview_working_hours()}</SectionTitle>
        <div className="mt-2"><ScheduleList schedules={data.values.work_schedules || []} note={data.values.work_schedule_note} compact={compact} /></div>
      </section>
      {!compact && (
        <section>
          <SectionTitle>{m.employer_job_preview_how_to_apply()}</SectionTitle>
          <p className="mt-3 text-sm leading-6 text-slate-600">{m.employer_job_preview_how_to_apply_body()}</p>
        </section>
      )}
    </div>
  )
}

function JobHero({ data, compact = false }) {
  const deadline = data.values.deadline ? `${formatDate(parseDateKey(data.values.deadline))} · ${formatDeadline(data.values.deadline)}` : m.employer_job_preview_empty()
  return (
    <section className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${compact ? '' : 'rounded-2xl'}`}>
      <div className="h-1 bg-gradient-to-r from-[var(--brand-primary)] via-[var(--brand-primary)] to-[var(--brand-primary-soft)]" />
      <div className={compact ? 'p-3' : 'p-5'}>
        <div className="flex items-start gap-3">
          {compact && <CompanyMark companyName={data.companyName} />}
          <div className="min-w-0 flex-1">
            <h2 className={`font-extrabold leading-snug text-slate-900 ${compact ? 'text-sm' : 'text-xl'}`}>{data.title}</h2>
            <p className={`mt-1 truncate font-semibold uppercase text-slate-400 ${compact ? 'text-[9px]' : 'text-xs'}`}>{data.companyName}</p>
          </div>
        </div>
        <div className={`mt-3 grid gap-2 ${compact ? 'grid-cols-1' : 'sm:grid-cols-3'}`}>
          <Metric compact={compact} icon={<WalletIcon />} label={m.employer_job_preview_filter_salary()} value={data.salary} />
          <Metric compact={compact} icon={<MapPinIcon />} label={m.employer_job_preview_filter_location()} value={data.locationLabel} />
          <Metric compact={compact} icon={<UserIcon />} label={m.employer_job_preview_filter_experience()} value={data.experienceLabel} />
        </div>
        <p className={`mt-3 flex items-start gap-1.5 text-slate-500 ${compact ? 'text-[9px]' : 'text-xs'}`}><CalendarIcon className="mt-0.5 text-[var(--brand-primary)]" />{m.employer_job_preview_deadline()} <strong className="text-slate-700">{deadline}</strong></p>
        <button type="button" className={`mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] font-bold text-white ${compact ? 'h-8 text-[10px]' : 'h-11 text-sm'}`}><ShieldCheckIcon /> {m.employer_job_preview_apply_now()}</button>
      </div>
    </section>
  )
}

function GeneralInfo({ data }) {
  const rows = [
    { icon: <ClipboardListIcon />, label: m.employer_job_preview_level(), value: data.positionLabel },
    { icon: <BookOpenIcon />, label: m.employer_job_preview_education(), value: data.educationLabel },
    { icon: <UsersIcon />, label: m.employer_job_preview_vacancies(), value: m.employer_job_preview_vacancy_count({ count: Number(data.values.number_of_vacancies) || 1 }) },
    { icon: <MapPinIcon />, label: m.employer_job_preview_work_type(), value: data.workTypeLabel },
    { icon: <ClockIcon />, label: m.employer_job_preview_employment_type(), value: data.employmentLabel },
    { icon: <UserIcon />, label: m.employer_job_preview_gender(), value: data.genderLabel },
  ].filter((item) => item.value)
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-extrabold text-slate-800">{m.employer_job_preview_general_info()}</h2>
      <dl className="mt-4 space-y-4">
        {rows.map((item) => (
          <div key={item.label} className="flex gap-3">
            <dt className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm text-slate-500">{item.icon}</dt>
            <dd><p className="text-xs text-slate-400">{item.label}</p><p className="mt-0.5 text-sm font-semibold text-slate-700">{item.value}</p></dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function RelatedCategories({ data }) {
  const names = [data.categoryName, ...data.domainNames].filter(Boolean)
  if (!names.length) return null
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-extrabold text-slate-800">{m.employer_job_preview_related_categories()}</h2>
      <div className="mt-3 flex flex-wrap gap-2">{names.map((name) => <Chip key={name} primary>{name}</Chip>)}</div>
    </section>
  )
}

export default function JobDetailPreview({ data, full = false }) {
  if (!full) {
    return (
      <div className="space-y-3">
        <JobHero data={data} compact />
        <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <SectionTitle compact>{m.employer_job_preview_job_details()}</SectionTitle>
          <div className="mt-3"><DetailContent data={data} compact /></div>
        </section>
      </div>
    )
  }
  return (
    <div className="bg-slate-100 p-4 sm:p-6">
      <JobHero data={data} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="border-l-4 border-[var(--brand-primary)] pl-3 text-lg font-extrabold text-slate-800">{m.employer_job_preview_job_details()}</h2>
          <div className="mt-5"><DetailContent data={data} /></div>
        </section>
        <aside className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3"><CompanyMark companyName={data.companyName} large /><p className="min-w-0 text-sm font-extrabold leading-5 text-slate-800">{data.companyName}</p></div>
          </section>
          <GeneralInfo data={data} />
          <RelatedCategories data={data} />
          {data.campaignName && <p className="rounded-xl bg-slate-200/70 px-3 py-2 text-center text-xs text-slate-500">{m.employer_job_preview_campaign({ name: data.campaignName })}</p>}
        </aside>
      </div>
    </div>
  )
}
