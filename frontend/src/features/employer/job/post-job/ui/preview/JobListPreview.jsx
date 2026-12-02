import { HeartIcon, MapPinIcon, UserIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Chip, CompanyMark } from './preview-parts'

// Tin như ứng viên thấy trong danh sách việc làm.
function JobListCard({ data, full = false }) {
  const requirementSummary = [
    data.experienceLabel,
    data.age,
    data.educationLabel,
    data.positionLabel,
    ...data.requiredSkillNames.slice(0, 2),
  ].filter(Boolean)

  return (
    <article className={`rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-[var(--brand-primary)] ${full ? 'p-5' : 'p-3'}`}>
      <div className={`flex items-start ${full ? 'gap-4' : 'gap-2.5'}`}>
        <CompanyMark companyName={data.companyName} large={full} />
        <div className="min-w-0 flex-1">
          <div className={`flex items-start justify-between ${full ? 'gap-4' : 'gap-2'}`}>
            <h3 className={`line-clamp-2 min-w-0 font-extrabold leading-snug text-slate-900 ${full ? 'text-base' : 'text-xs'}`}>{data.title}</h3>
            <span className={`shrink-0 text-right font-extrabold text-[var(--brand-primary)] ${full ? 'text-sm' : 'max-w-[86px] text-[10px]'}`}>{data.salary}</span>
          </div>
          <p className={`mt-1 truncate font-semibold uppercase text-slate-400 ${full ? 'text-xs' : 'text-[9px]'}`}>{data.companyName}</p>

          <div className="mt-2 flex flex-wrap gap-1.5">
            <Chip primary><MapPinIcon /> {data.locationLabel}</Chip>
            <Chip><UserIcon /> {data.experienceLabel}</Chip>
          </div>

          <div className={`mt-3 border-t border-slate-100 pt-2.5 ${full ? 'flex items-center justify-between gap-4' : ''}`}>
            <p className={`min-w-0 truncate text-slate-500 ${full ? 'text-xs' : 'text-[9px]'}`}>
              {requirementSummary.length ? requirementSummary.join('  |  ') : m.employer_job_preview_see_requirements()}
            </p>
            <span className={`shrink-0 items-center gap-3 ${full ? 'flex' : 'mt-2 flex justify-between'}`}>
              <span className="text-[10px] text-slate-400">{m.employer_job_preview_posted_today()}</span>
              <button type="button" aria-label={m.employer_job_preview_save_job()} className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-xs text-slate-400"><HeartIcon /></button>
            </span>
          </div>
        </div>
      </div>
    </article>
  )
}

export default function JobListPreview({ data, full = false }) {
  if (!full) return <JobListCard data={data} />
  return (
    <div className="rounded-xl bg-slate-100 p-5 sm:p-7">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--brand-primary)]">{m.employer_job_preview_career_opportunities()}</p>
          <h2 className="mt-1 text-xl font-extrabold text-slate-900">{m.employer_job_preview_latest_jobs()}</h2>
        </div>
        <span className="text-xs text-slate-500">{m.employer_job_preview_one_matching_job()}</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="hidden rounded-xl border border-slate-200 bg-white p-4 lg:block">
          <p className="text-sm font-bold text-slate-800">{m.employer_job_preview_filter_jobs()}</p>
          {[m.employer_job_preview_filter_keyword(), m.employer_job_preview_filter_location(), m.employer_job_preview_filter_experience(), m.employer_job_preview_filter_salary()].map((label) => (
            <div key={label} className="mt-4">
              <p className="mb-1.5 text-xs text-slate-500">{label}</p>
              <div className="h-9 rounded-md border border-slate-200 bg-slate-50" />
            </div>
          ))}
        </aside>
        <div>
          <JobListCard data={data} full />
        </div>
      </div>
    </div>
  )
}
