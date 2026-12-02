import { MoreHorizontalIcon } from 'lucide-react'
import { jobMenuItems } from '@/features/employer/job/manage-job'
import { jobDisplayTitle, JobStatusBadge } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { IconButton, Menu } from '@/shared/ui/core'
import { CandidatesCell, DeadlineCell, JobCell, ViewsCell } from './JobListCells'

/** Cột của bảng tin tuyển dụng; sắp xếp theo `ordering` cũ của API (`candidates`, `views`, `deadline`). */
export function jobListColumns({ actions, candidateDataAccess }) {
  return [
    { key: 'job', title: m.employer_job_list_col_job(), card: 'title', minWidth: 280, render: (job) => <JobCell job={job} candidateDataAccess={candidateDataAccess} /> },
    { key: 'status', title: m.employer_job_list_col_status(), width: 130, render: (job) => <JobStatusBadge job={job} /> },
    { key: 'candidates', title: m.employer_job_list_col_candidates(), sortField: 'candidates', width: 170, render: (job) => <CandidatesCell job={job} candidateDataAccess={candidateDataAccess} /> },
    { key: 'views', title: m.employer_job_list_col_views(), sortField: 'views', width: 120, render: (job) => <ViewsCell job={job} /> },
    { key: 'deadline', title: m.employer_job_list_col_closes(), sortField: 'deadline', width: 140, render: (job) => <DeadlineCell job={job} /> },
    {
      key: 'actions',
      title: <span className="sr-only">{m.employer_job_list_col_actions()}</span>,
      align: 'right',
      width: 56,
      card: 'plain',
      render: (job) => {
        const items = jobMenuItems(job, actions)
        if (!items.length) return null
        return (
          <Menu
            items={items}
            trigger={(
              <IconButton label={m.employer_job_list_more_actions({ title: jobDisplayTitle(job) })} disabled={actions.isBusy(job)}>
                <MoreHorizontalIcon aria-hidden />
              </IconButton>
            )}
          />
        )
      },
    },
  ]
}
