import { useQuery } from '@tanstack/react-query'
import { CalendarIcon, CircleCheckIcon } from 'lucide-react'
import { ApplicationStatusBadge, applicationKeys, getRecruiterApplicationPage } from '@/entities/application/application'
import { JobStatusBadge } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { formatDate } from '@/shared/lib/format'
import { Badge, Button, QueryState, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const PAGE_SIZE = 50

/**
 * Tab "Lịch sử ứng tuyển": mọi tin của công ty mà ứng viên này đang ứng tuyển, mới nhất trước,
 * với trạng thái tin và trạng thái hồ sơ. "Xem chi tiết" chuyển drawer sang hồ sơ đó.
 */
export default function ApplicationJobHistoryTab({ application, onOpen }) {
  const params = { candidate: application.candidate_public_id, ordering: '-applied_at', page_size: PAGE_SIZE }
  const query = useQuery({
    queryKey: applicationKeys.recruiterList(params),
    queryFn: () => getRecruiterApplicationPage(params),
    enabled: Boolean(application.candidate_public_id),
  })
  const count = query.data?.count ?? 0

  return (
    <Panel
      title={(
        <span className="inline-flex items-center gap-2">
          {m.employer_workspace_app_job_history_title()}
          {count > 0 && <Badge tone="brand">{m.employer_workspace_app_job_history_count({ count })}</Badge>}
        </span>
      )}
      description={m.employer_workspace_app_job_history_description()}
    >
      <QueryState
        query={query}
        errorTitle={m.employer_workspace_app_job_history_error()}
        skeleton={<SkeletonText lines={4} />}
      >
        {(data) => (
          <ol className="m-0 flex list-none flex-col gap-3 p-0" aria-label={m.employer_workspace_app_job_history_title()}>
            {(data.results || []).map((item) => {
              const current = item.public_id === application.public_id
              return (
                <li key={item.public_id} className="flex gap-3">
                  <span aria-hidden className="mt-4 hidden size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft sm:flex">
                    <span className={cx('size-2.5 rounded-full', current ? 'bg-brand' : 'bg-line-strong')} />
                  </span>
                  <article
                    aria-current={current ? 'true' : undefined}
                    className={cx('min-w-0 flex-1 rounded-xl border bg-surface', current ? 'border-brand' : 'border-line')}
                  >
                    <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3">
                      <h3 className="m-0 min-w-0 text-[15px] font-semibold text-fg">{item.job_title}</h3>
                      {item.job_effective_state && <JobStatusBadge job={{ effective_state: item.job_effective_state }} />}
                      {current
                        ? <span className="ml-auto text-xs font-medium text-brand-strong">{m.employer_workspace_app_job_history_current()}</span>
                        : (
                          <Button size="sm" className="ml-auto" onClick={() => onOpen(item)}>
                            {m.employer_workspace_app_job_history_open()}
                          </Button>
                        )}
                    </header>
                    <dl className="m-0 flex flex-wrap gap-x-6 gap-y-2 px-4 py-3 text-[13px]">
                      <div className="flex items-center gap-2">
                        <dt className="flex items-center gap-1.5 text-fg-subtle"><CircleCheckIcon aria-hidden />{m.employer_workspace_app_job_history_status()}</dt>
                        <dd className="m-0"><ApplicationStatusBadge status={item.status} variant="dot" /></dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <dt className="flex items-center gap-1.5 text-fg-subtle"><CalendarIcon aria-hidden />{m.employer_workspace_app_job_history_applied()}</dt>
                        <dd className="m-0 font-medium tabular-nums">{formatDate(item.applied_at)}</dd>
                      </div>
                    </dl>
                  </article>
                </li>
              )
            })}
          </ol>
        )}
      </QueryState>
    </Panel>
  )
}
