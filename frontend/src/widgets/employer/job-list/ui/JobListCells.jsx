import { MapPinIcon, ZapIcon } from 'lucide-react'
import {
  employerJobApplicationsPath,
  employerJobPath,
  formatApplyRate,
  formatLocations,
  jobDeadlineMeta,
  jobDisplayTitle,
  jobHiddenReason,
} from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { cx } from '@/shared/lib/cx'
import { formatNumber } from '@/shared/lib/format'
import { Avatar, Badge, TextLink, Tooltip } from '@/shared/ui/core'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'

const DEADLINE_TONES = { danger: 'text-danger', warning: 'text-warning', neutral: 'text-fg-muted', muted: 'text-fg-faint' }
const count = (value) => formatNumber(value || 0)

function RecentCandidates({ job }) {
  const previews = (job.candidate_previews || []).slice(0, 3)
  if (!previews.length) return null
  return (
    <ul aria-label={m.employer_job_list_recent_candidates({ title: jobDisplayTitle(job) })} className="m-0 flex list-none p-0 pl-1.5">
      {previews.map((candidate) => (
        <li key={candidate.application_public_id || candidate.public_id} className="-ml-1.5">
          <TextLink
            aria-label={m.employer_job_list_open_application({ name: candidate.full_name })}
            title={[candidate.full_name, candidate.cv_title].filter(Boolean).join(' · ')}
            to={employerJobApplicationsPath(job, { applicationId: candidate.application_public_id })}
            className="block rounded-full ring-2 ring-surface"
          >
            <Avatar size="xs" src={candidate.avatar_url || undefined} name={candidate.full_name} />
          </TextLink>
        </li>
      ))}
    </ul>
  )
}

export function JobCell({ job, candidateDataAccess }) {
  const location = formatLocations(job)
  const reason = jobHiddenReason(job)
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <TextLink to={employerJobPath(job.public_id)} className={cx('font-semibold', !job.title && 'italic text-fg-muted')}>
        {jobDisplayTitle(job)}
      </TextLink>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
        <CodeBadge code={job.code} />
        {location && <span className="inline-flex min-w-0 items-center gap-1"><MapPinIcon aria-hidden />{location}</span>}
        {job.campaign_name && (
          <TextLink quiet to={employerAppPath(`/chien-dich/${job.campaign}`)} className="inline-flex min-w-0 items-center gap-1">
            <ZapIcon aria-hidden /><span className="truncate">{job.campaign_name}</span>
          </TextLink>
        )}
        {candidateDataAccess && <RecentCandidates job={job} />}
      </div>
      {reason && <span className="text-xs text-danger">{reason}</span>}
    </div>
  )
}

export function CandidatesCell({ job, candidateDataAccess }) {
  const total = job.candidate_count ?? (job.candidate_previews || []).length
  const unviewed = job.unviewed_application_count || 0
  if (!job.application_count) return <span className="text-fg-faint">{m.employer_job_list_no_applications()}</span>
  const label = m.employer_job_list_candidate_count({ count: count(total) })
  const newBadge = unviewed > 0 && <Badge tone="brand">{m.employer_job_list_new_count({ count: unviewed })}</Badge>
  if (!candidateDataAccess) return <span className="flex flex-wrap items-center gap-1.5"><strong className="font-semibold">{label}</strong>{newBadge}</span>
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <TextLink
        to={employerJobApplicationsPath(job)}
        title={job.application_count > total ? m.employer_job_list_submission_count({ count: job.application_count }) : undefined}
        className="font-semibold"
      >
        {label}
      </TextLink>
      {newBadge && (
        <TextLink aria-label={m.employer_job_list_unviewed_count({ count: unviewed })} to={employerJobApplicationsPath(job, { scope: 'unread' })}>
          {newBadge}
        </TextLink>
      )}
    </span>
  )
}

export function ViewsCell({ job }) {
  const rate = formatApplyRate(job.candidate_count ?? job.application_count, job.view_count)
  return (
    <span className="flex flex-col">
      <span className="tabular-nums">{count(job.view_count)}</span>
      {rate && (
        <Tooltip content={m.employer_job_header_apply_rate_tooltip()}>
          <span tabIndex={0} className="text-xs text-fg-muted">{m.employer_job_list_apply_rate_suffix({ rate })}</span>
        </Tooltip>
      )}
    </span>
  )
}

export function DeadlineCell({ job }) {
  const deadline = jobDeadlineMeta(job)
  return (
    <span className="flex flex-col" title={deadline.windowEnds ? m.employer_job_list_window_ends() : undefined}>
      <span className="tabular-nums">{deadline.date || m.employer_job_list_no_deadline()}</span>
      <span className={cx('text-xs', DEADLINE_TONES[deadline.tone])}>{deadline.hint}</span>
    </span>
  )
}
