import { ArrowRightIcon, ClockIcon, FlameIcon, SearchIcon, SparklesIcon } from 'lucide-react'
import { CompanyLogo } from '@/entities/company/company'
import { formatLocations, formatNumber, formatSalary } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { SUGGESTED_JOBS_LIMIT } from '../model/use-suggested-jobs'
import SearchDropdownEmpty from './SearchDropdownEmpty'
import { Highlight, SearchOption, SectionTitle } from './SearchOption'

function heading({ source, query, noMatch }) {
  if (source === 'matches') return { icon: <SearchIcon />, text: m.candidate_search_jobs_matching({ query: query?.q }) }
  if (source === 'ai') return { icon: <SparklesIcon className="text-amber-500" />, text: m.candidate_search_jobs_ai() }
  if (source === 'recent') return { icon: <ClockIcon />, text: m.candidate_search_jobs_recent({ query: query?.q }) }
  return { icon: <FlameIcon />, text: noMatch ? m.candidate_search_jobs_no_match() : m.candidate_search_jobs_newest() }
}

/** Cột phải: tin tuyển dụng theo nguồn của use-suggested-jobs, có logo công ty. */
export default function SuggestedJobsSection({ suggested, onSelectJob, onSeeAll }) {
  const { source, jobs, total, query, loading } = suggested
  const { icon, text } = heading(suggested)
  const canSeeAll = !loading && (source === 'ai' || ((source === 'matches' || source === 'recent') && total > jobs.length))

  return (
    <div className="min-w-0 flex-1 p-3 md:min-w-[360px]">
      <SectionTitle
        action={canSeeAll && (
          <button type="button" onClick={onSeeAll} className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-medium text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)]">
            {source === 'ai' ? m.candidate_search_see_more() : m.candidate_search_see_all({ count: formatNumber(total) })}<ArrowRightIcon />
          </button>
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5"><span className="shrink-0">{icon}</span><span className="truncate">{text}</span></span>
      </SectionTitle>
      {loading ? (
        <ul className="space-y-1">{Array.from({ length: SUGGESTED_JOBS_LIMIT }).map((_, index) => <li key={index} className="h-[54px] animate-pulse rounded-lg bg-gray-50" />)}</ul>
      ) : jobs.length === 0 ? <SearchDropdownEmpty /> : (
        <div role="listbox" aria-label={m.candidate_search_suggested_jobs()}>
          {jobs.map((job) => (
            <SearchOption key={job.public_id} id={`job-${job.public_id}`} onClick={() => onSelectJob(job)} className="!gap-3 !rounded-xl">
              <CompanyLogo company={{ company_name: job.company_name, logo_url: job.company_logo_url }} width={40} height={40} className="h-10 w-10 rounded-lg text-sm" imageClassName="p-1" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-gray-800 transition-colors group-hover:text-[var(--brand-primary)]">
                  {source === 'matches' ? <Highlight text={job.title} query={query?.q} /> : job.title}
                </span>
                <span className="block truncate text-xs text-gray-400">{[job.company_name, formatLocations(job)].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-0.5">
                <span className="text-xs font-semibold text-[var(--brand-primary)]">{formatSalary(job)}</span>
                {source === 'ai' && job.match_score > 0 && <span className="rounded-full bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-600">{m.candidate_search_match_score({ score: job.match_score })}</span>}
              </span>
            </SearchOption>
          ))}
        </div>
      )}
    </div>
  )
}
