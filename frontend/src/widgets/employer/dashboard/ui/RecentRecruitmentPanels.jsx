import { FileTextIcon, InboxIcon, PlusIcon } from 'lucide-react'
import { ApplicationStatusBadge, CandidateCell } from '@/entities/application/application'
import { JobStatusBadge } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatDate, formatNumber } from '@/shared/lib/format'
import { EmptyState, LinkButton, TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const JOBS_PATH = employerAppPath('/tin-tuyen-dung')
const APPLICATIONS_PATH = employerAppPath('/ho-so-ung-tuyen')

function RecentPanel({ title, description, to, children }) {
  return (
    <Panel
      flush
      title={title}
      description={description}
      actions={<TextLink to={to} className="text-[13px]">{m.employer_workspace_dash_view_all()}</TextLink>}
    >
      {children}
    </Panel>
  )
}

export function RecentJobsPanel({ jobs = [], jobActionTarget }) {
  return (
    <RecentPanel title={m.employer_workspace_dash_recent_jobs_title()} description={m.employer_workspace_dash_recent_jobs_description()} to={JOBS_PATH}>
      {jobs.length ? (
        <ul className="m-0 list-none divide-y divide-line p-0">
          {jobs.map((job) => (
            <li key={job.public_id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
              <div className="min-w-0 flex-1">
                <TextLink quiet to={`${JOBS_PATH}/${job.public_id}`} className="block truncate text-sm font-semibold">{job.title}</TextLink>
                <p className="mt-0.5 text-[13px] text-fg-subtle">
                  {m.employer_workspace_dash_job_created({ date: formatDate(job.created_at) })}
                  {' · '}{formatNumber(job.application_count)} {m.employer_workspace_dash_applications_unit({ count: job.application_count })}
                  {' · '}{formatNumber(job.view_count)} {m.employer_workspace_dash_views_unit({ count: job.view_count })}
                </p>
              </div>
              {/* Bảng tin trả trạng thái hiệu lực trong `status`. */}
              <JobStatusBadge job={{ effective_state: job.status, status: job.status_label }} className="self-start sm:self-center" />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          compact
          icon={<FileTextIcon />}
          title={m.employer_workspace_dash_empty_jobs_title()}
          description={m.employer_workspace_dash_empty_jobs_text()}
          action={<LinkButton to={jobActionTarget} size="sm" variant="primary" icon={<PlusIcon aria-hidden />}>{m.employer_workspace_dash_new_job()}</LinkButton>}
        />
      )}
    </RecentPanel>
  )
}

export function RecentApplicationsPanel({ applications = [] }) {
  return (
    <RecentPanel
      title={m.employer_workspace_dash_recent_applications_title()}
      description={m.employer_workspace_dash_recent_applications_description()}
      to={APPLICATIONS_PATH}
    >
      {applications.length ? (
        <ul className="m-0 list-none divide-y divide-line p-0">
          {applications.map((application) => (
            <li key={application.public_id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <CandidateCell
                  name={application.candidate_name}
                  title={(
                    <TextLink quiet to={`${APPLICATIONS_PATH}?job=${encodeURIComponent(application.job_public_id)}`}>
                      {application.candidate_name}
                    </TextLink>
                  )}
                  meta={`${application.job_title} · ${formatDate(application.applied_at)}`}
                />
              </div>
              <ApplicationStatusBadge status={application.status} className="shrink-0" />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          compact
          icon={<InboxIcon />}
          title={m.employer_workspace_dash_empty_applications_title()}
          description={m.employer_workspace_dash_empty_applications_text()}
        />
      )}
    </RecentPanel>
  )
}
