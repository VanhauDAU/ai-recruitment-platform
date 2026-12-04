import { useQuery } from '@tanstack/react-query'
import { EyeIcon, MailOpenIcon, MessageSquareDotIcon, UsersIcon } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  EMPLOYER_CAPABILITIES,
  EmployerReadinessGateState,
  useEmployerReadiness,
} from '@/entities/account/employer-profile'
import {
  applicationSummary,
  formatApplyRate,
  getEmployerJob,
  jobKeys,
  publicJobUrl,
} from '@/entities/job/job'
import { JobDeadlineDialog, useJobActions } from '@/features/employer/job/manage-job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatNumber } from '@/shared/lib/format'
import { getReturnUrl } from '@/shared/lib/return-url'
import { Alert, Button, Skeleton, SkeletonText, Tabs } from '@/shared/ui/core'
import { PageHeader, StatTiles } from '@/shared/ui/layout'
import JobApplicationsTab from './JobApplicationsTab'
import JobDetailHeader from './JobDetailHeader'
import JobEngagementTab from './JobEngagementTab'
import JobInformationTab from './JobInformationTab'
import JobVisibilityAlert from './JobVisibilityAlert'

const TABS = ['apply_cv', 'viewed_job', 'job']
// Ô số liệu mở thẳng tab/bộ lọc tương ứng.
const TILE_FILTERS = { all: 'all', submitted: 'submitted', unanswered: 'unanswered' }

function metricTiles(job, summary) {
  const rate = formatApplyRate(summary.total, job.view_count)
  return [
    {
      key: 'views',
      value: 'views',
      icon: <EyeIcon aria-hidden />,
      label: m.employer_job_header_views(),
      count: formatNumber(job.view_count || 0),
      hint: job.impression_count ? m.employer_job_header_impressions({ count: formatNumber(job.impression_count) }) : undefined,
    },
    {
      key: 'total',
      value: 'all',
      icon: <UsersIcon aria-hidden />,
      label: m.employer_job_header_candidates(),
      count: formatNumber(summary.total),
      hint: rate ? m.employer_job_header_apply_rate({ rate }) : undefined,
    },
    { key: 'unviewed', value: 'submitted', icon: <MailOpenIcon aria-hidden />, label: m.employer_job_header_unviewed(), count: formatNumber(summary.unviewed) },
    {
      key: 'unanswered',
      value: 'unanswered',
      icon: <MessageSquareDotIcon aria-hidden />,
      label: m.employer_job_header_unanswered(),
      count: formatNumber(summary.unanswered),
      hint: m.employer_job_header_unanswered_tooltip(),
    },
  ]
}

function DetailSkeleton() {
  return (
    <div aria-label={m.employer_job_detail_loading_aria()} className="flex flex-col gap-4">
      <Skeleton height={28} width="45%" />
      <Skeleton height={72} />
      <SkeletonText lines={6} />
    </div>
  )
}

/** Không gian làm việc của một tin: đầu trang + thao tác, cảnh báo hiển thị, số liệu và ba tab. */
export default function EmployerJobDetail({ publicId }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [deadlineAction, setDeadlineAction] = useState(null)
  const actions = useJobActions()
  const readiness = useEmployerReadiness()
  const jobQuery = useQuery({ queryKey: jobKeys.employerDetail(publicId), queryFn: () => getEmployerJob(publicId) })
  const requestedTab = searchParams.get('active_tab')
  const activeTab = TABS.includes(requestedTab) ? requestedTab : 'apply_cv'
  const cvFilter = searchParams.get('cv_filter') || 'all'

  function updateParams(changes) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
      return next
    }, { replace: true })
  }
  const selectCvFilter = (key) => updateParams({ active_tab: 'apply_cv', cv_filter: key === 'all' ? '' : key })

  if (jobQuery.isPending) return <DetailSkeleton />
  if (jobQuery.isError) {
    const notFound = jobQuery.error?.response?.status === 404
    return (
      <>
        <PageHeader back={employerAppPath('/tin-tuyen-dung')} backLabel={m.employer_job_detail_back_to_jobs()} title={m.employer_workspace_title_job_detail()} />
        <Alert
          tone="danger"
          title={notFound
            ? m.employer_job_detail_not_found()
            : m.employer_job_detail_load_failed({ reason: getApiErrorMessage(jobQuery.error, m.employer_job_detail_try_later()) })}
          action={!notFound && <Button size="sm" onClick={() => jobQuery.refetch()}>{m.employer_job_detail_retry()}</Button>}
        />
      </>
    )
  }

  const job = jobQuery.data
  const summary = applicationSummary(job)
  const tileValue = activeTab === 'viewed_job' ? 'views' : activeTab === 'apply_cv' ? TILE_FILTERS[cvFilter] : undefined
  const tabs = [
    {
      value: 'apply_cv',
      label: m.employer_job_detail_tab_cv(),
      count: formatNumber(summary.total),
      content: readiness.canAccessCandidateData ? (
        <JobApplicationsTab job={job} summary={summary} filter={cvFilter} onFilterChange={selectCvFilter} publicUrl={publicJobUrl(job)} />
      ) : (
        <EmployerReadinessGateState
          compact
          capability={EMPLOYER_CAPABILITIES.CANDIDATE_DATA}
          checking={readiness.isChecking}
          error={readiness.isAccessError}
          readiness={readiness.readiness}
          onRetry={readiness.profileQuery.refetch}
        />
      ),
    },
    { value: 'viewed_job', label: m.employer_job_detail_tab_viewed(), content: <JobEngagementTab job={job} applicants={summary.total} /> },
    { value: 'job', label: m.employer_job_detail_tab_job(), content: <JobInformationTab job={job} /> },
  ]

  return (
    <>
      <JobDetailHeader job={job} actions={actions} onDeadlineAction={setDeadlineAction} returnUrl={getReturnUrl(searchParams)} />
      <JobVisibilityAlert job={job} onResubmit={() => actions.resubmit(job)} resubmitting={actions.resubmitting} />
      <StatTiles
        ariaLabel={m.employer_job_detail_metrics_aria()}
        items={metricTiles(job, summary)}
        value={tileValue}
        onChange={(value) => (value === 'views' ? updateParams({ active_tab: 'viewed_job', cv_filter: '' }) : selectCvFilter(value || 'all'))}
      />
      <Tabs
        ariaLabel={m.employer_job_detail_tabs_aria()}
        className="min-w-0 rounded-xl border border-line bg-surface"
        listClassName="px-3 sm:px-5"
        panelClassName="p-4 sm:p-5"
        value={activeTab}
        onChange={(tab) => updateParams({ active_tab: tab })}
        items={tabs}
      />
      <JobDeadlineDialog job={job} action={deadlineAction} onClose={() => setDeadlineAction(null)} />
      {actions.confirmationModal}
    </>
  )
}
