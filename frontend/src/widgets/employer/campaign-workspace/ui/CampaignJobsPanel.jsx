import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { FileSearch, FileX, Info, Plus } from 'lucide-react'
import { useState } from 'react'
import { campaignKeys, getCampaignJobPerformance } from '@/entities/campaign/campaign'
import { employerJobPath } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { useCurrentUrl } from '@/shared/hooks/use-current-url'
import { formatDate, formatNumber } from '@/shared/lib/format'
import { withReturnUrl } from '@/shared/lib/return-url'
import { Alert, Button, EmptyState, LinkButton, QueryState, Segmented, Select, Skeleton, SkeletonText, TextLink } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel } from '@/shared/ui/layout'
import HelpTip from '@/shared/ui/HelpTip'
import { JobActions, JobStatus, Metric } from './JobReportCells'
import { formatRate, JOB_STATUS, jobStatusText } from './job-report'
import { RANGE_OPTIONS } from './campaign-overview-options'
import CampaignPerformanceChart from './CampaignPerformanceChart'
import MetricTiles from './MetricTiles'

const STATUS_FILTERS = {
  active: (job) => job.status === 'active' && !job.is_expired,
  expired: (job) => job.is_expired,
}
const filterJobs = (jobs, status) => (status ? jobs.filter(STATUS_FILTERS[status] || ((job) => job.status === status)) : jobs)

// Tin không có số đo (`available` false) để trống như dấu "—" trên bảng.
const metric = (key) => (job) => (job.available ? job[key] : '')
function exportColumns(campaignPaused) {
  return [
    { label: m.employer_campaign_jobs_col_job(), value: (job) => job.title || m.employer_campaign_untitled_draft() },
    { label: m.employer_campaign_list_col_status(), value: (job) => jobStatusText(job, campaignPaused) },
    { label: m.employer_job_list_col_closes(), value: (job) => job.deadline || m.employer_campaign_jobs_no_deadline() },
    { label: m.employer_campaign_jobs_col_impressions(), value: metric('impressions') },
    { label: m.employer_campaign_jobs_col_views(), value: metric('views') },
    { label: m.employer_campaign_jobs_col_view_rate(), value: (job) => formatRate(job.view_rate) },
    { label: m.employer_campaign_jobs_col_applications(), value: metric('applications') },
    { label: m.employer_campaign_jobs_col_application_rate(), value: (job) => formatRate(job.application_rate) },
  ]
}

/** Cột bảng "Hiệu quả theo từng tin". */
function jobColumns({ campaignPaused, candidateDataAccess, selectedId, onViewReport, here }) {
  return [
    {
      key: 'job',
      title: m.employer_campaign_jobs_col_job(),
      card: 'title',
      minWidth: 220,
      render: (job) => (
        <div className="flex min-w-0 flex-col gap-1">
          <TextLink to={withReturnUrl(employerJobPath(job.public_id), here)} className="font-semibold">{job.title || m.employer_campaign_untitled_draft()}</TextLink>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-fg-subtle">
            <JobStatus job={job} campaignPaused={campaignPaused} />
            {m.employer_campaign_jobs_deadline({ date: formatDate(job.deadline, { fallback: m.employer_campaign_jobs_no_deadline() }) })}
          </span>
        </div>
      ),
    },
    { key: 'impressions', title: m.employer_campaign_jobs_col_impressions(), align: 'right', render: (job) => <Metric job={job} value={job.impressions} /> },
    { key: 'views', title: m.employer_campaign_jobs_col_views(), align: 'right', render: (job) => <Metric job={job} value={job.views} /> },
    {
      key: 'view-rate',
      title: <>{m.employer_campaign_jobs_col_view_rate()}<HelpTip>{m.employer_campaign_jobs_view_rate_formula()}</HelpTip></>,
      align: 'right',
      render: (job) => <strong className="font-semibold">{formatRate(job.view_rate)}</strong>,
    },
    {
      key: 'applications',
      title: m.employer_campaign_jobs_col_applications(),
      align: 'right',
      render: (job) => (job.available && candidateDataAccess
        ? <TextLink to={employerAppPath(`/ho-so-ung-tuyen?job=${job.public_id}`)}>{formatNumber(job.applications)}</TextLink>
        : <Metric job={job} value={job.applications} />),
    },
    {
      key: 'application-rate',
      title: <>{m.employer_campaign_jobs_col_application_rate()}<HelpTip>{m.employer_campaign_jobs_application_rate_formula()}</HelpTip></>,
      align: 'right',
      render: (job) => <strong className="font-semibold">{formatRate(job.application_rate)}</strong>,
    },
    {
      key: 'actions',
      align: 'right',
      card: 'plain',
      render: (job) => (
        <JobActions job={job} campaignPaused={campaignPaused} selected={job.public_id === selectedId} onViewReport={onViewReport} />
      ),
    },
  ]
}

function ReportMetrics({ summary, updating }) {
  const items = [
    [m.employer_campaign_metric_impressions(), formatNumber(summary?.impressions)],
    [m.employer_campaign_metric_views(), formatNumber(summary?.views)],
    [m.employer_campaign_metric_applications(), formatNumber(summary?.applications)],
    [m.employer_campaign_metric_view_rate(), formatRate(summary?.view_rate)],
    [m.employer_campaign_metric_application_rate(), formatRate(summary?.application_rate)],
  ]
  return (
    <div aria-busy={updating}>
      <MetricTiles items={items.map(([label, value]) => ({ key: label, label, value: updating ? <Skeleton width={64} height={24} /> : value }))} />
    </div>
  )
}

/**
 * Tab Tin tuyển dụng: báo cáo tổng hợp hoặc riêng một tin (chọn ở bảng), biểu đồ theo ngày và
 * bảng hiệu quả từng tin. Đổi bộ lọc trạng thái bảng không đổi phạm vi báo cáo.
 */
export default function CampaignJobsPanel({ publicId, campaign, candidateDataAccess = false }) {
  const [days, setDays] = useState(7)
  const [jobPublicId, setJobPublicId] = useState('')
  const [status, setStatus] = useState('')
  const query = useQuery({
    queryKey: campaignKeys.jobPerformance(publicId, days, jobPublicId),
    queryFn: () => getCampaignJobPerformance(publicId, days, jobPublicId),
    enabled: Boolean(publicId),
    placeholderData: keepPreviousData,
  })
  const paused = campaign?.status === 'paused'
  // Mở tin từ đây thì quay lại (hoặc lưu xong) về đúng trang chiến dịch này.
  const here = useCurrentUrl()
  const addJob = (
    <LinkButton size="sm" variant="primary" icon={<Plus aria-hidden />} to={withReturnUrl(employerAppPath(`/tin-tuyen-dung/tao-moi?campaign=${publicId}`), here)}>
      {m.employer_campaign_jobs_add()}
    </LinkButton>
  )

  return (
    <div className="flex flex-col gap-4">
      {paused && <Alert tone="warning" title={m.employer_campaign_paused_title()}>{m.employer_campaign_jobs_paused_description()}</Alert>}
      {query.isError && !query.data ? (
        <Panel title={m.employer_campaign_jobs_table_title()} actions={addJob}>
          <Alert
            tone="danger"
            title={m.employer_campaign_jobs_load_error()}
            action={<Button size="sm" onClick={() => query.refetch()}>{m.employer_campaign_retry()}</Button>}
          />
        </Panel>
      ) : (
      <QueryState
        query={query}
        skeleton={<Panel><SkeletonText lines={9} /></Panel>}
        errorTitle={m.employer_campaign_jobs_load_error()}
        isEmpty={(data) => !data?.jobs?.length}
        empty={<Panel><EmptyState icon={<FileX />} title={m.employer_campaign_jobs_empty()} action={addJob} /></Panel>}
      >
        {(performance) => {
          const jobs = performance.jobs
          const selected = jobs.find((job) => job.public_id === jobPublicId)
          const updating = query.isFetching && query.isPlaceholderData
          const rows = filterJobs(jobs, status)
          return (
            <>
              <Panel
                title={(
                  <span className="flex min-w-0 flex-wrap items-baseline gap-1.5">
                    <span>{m.employer_campaign_jobs_report_label()}</span>
                    {selected
                      ? <TextLink to={withReturnUrl(employerJobPath(selected.public_id), here)}>{selected.title || m.employer_campaign_untitled_draft()}</TextLink>
                      : <span className="text-brand-strong">{m.employer_campaign_jobs_all_in_campaign({ count: jobs.length })}</span>}
                  </span>
                )}
                description={selected ? m.employer_campaign_jobs_scope_selected() : m.employer_campaign_jobs_scope_all({ count: jobs.length })}
                actions={(
                  <>
                    {selected && <Button size="sm" onClick={() => setJobPublicId('')}>{m.employer_campaign_jobs_view_summary()}</Button>}
                    {addJob}
                  </>
                )}
              >
                <div className="flex flex-col gap-4">
                  <ReportMetrics summary={performance.summary} updating={updating} />
                  <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
                    <div className="flex min-w-0 flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Segmented
                          size="sm"
                          aria-label={m.employer_campaign_jobs_range_aria()}
                          value={days}
                          onChange={setDays}
                          options={RANGE_OPTIONS.map((option) => ({ value: option.value, label: option.label() }))}
                        />
                        <span className="hidden text-xs text-fg-subtle sm:inline">{m.employer_campaign_jobs_daily()}</span>
                      </div>
                      <div aria-busy={updating}>
                        {updating ? <SkeletonText lines={6} /> : <CampaignPerformanceChart data={performance.daily || []} />}
                      </div>
                    </div>
                    <aside className="self-start rounded-lg bg-brand-soft p-4 text-sm text-fg-muted">
                      <p><strong className="text-fg">{m.employer_campaign_jobs_48h()}</strong>{m.employer_campaign_jobs_48h_tip()}</p>
                      {candidateDataAccess && (
                        <LinkButton size="sm" className="mt-3" icon={<FileSearch aria-hidden />} to={employerAppPath(`/ho-so-ung-tuyen?campaign=${publicId}`)}>
                          {m.employer_campaign_jobs_check_cv()}
                        </LinkButton>
                      )}
                    </aside>
                  </div>
                </div>
              </Panel>

              <Panel
                flush
                title={m.employer_campaign_jobs_table_title()}
                description={m.employer_campaign_jobs_table_description()}
                actions={(
                  <>
                    <div className="w-full sm:w-44">
                      <Select
                        aria-label={m.employer_campaign_jobs_status_filter_aria()}
                        value={status}
                        onChange={setStatus}
                        options={[
                          { value: '', label: m.employer_campaign_jobs_all_statuses() },
                          ...Object.entries(JOB_STATUS).map(([value, item]) => ({ value, label: item.label() })),
                          { value: 'expired', label: m.employer_campaign_jobs_expired() },
                        ]}
                      />
                    </div>
                    <DataActions
                      rows={rows}
                      columns={exportColumns(paused)}
                      filename={`${campaign?.name || 'chien-dich'}-hieu-qua-theo-tin`}
                      exportLabel={m.employer_campaign_jobs_export({ count: rows.length })}
                      onRefresh={() => query.refetch()}
                      refreshing={query.isFetching}
                    />
                  </>
                )}
              >
                <div data-testid="campaign-performance-table">
                  <DataTable
                    columns={jobColumns({ campaignPaused: paused, candidateDataAccess, selectedId: jobPublicId, onViewReport: (job) => setJobPublicId(job.public_id), here })}
                    rows={rows}
                    loading={updating && performance.range?.days !== days}
                    activeKey={jobPublicId}
                    caption={m.employer_campaign_jobs_table_title()}
                  />
                </div>
              </Panel>

              <div className="flex flex-col gap-1 text-xs text-fg-subtle">
                <p className="flex items-start gap-1.5">
                  <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  {m.employer_campaign_jobs_note_data_from({ date: formatDate(performance.data_available_from, { fallback: m.employer_campaign_jobs_no_deadline() }) })}
                </p>
                <p>{m.employer_campaign_jobs_note_analytics()}</p>
                <p>{m.employer_campaign_jobs_note_delay()}</p>
              </div>
            </>
          )
        }}
      </QueryState>
      )}
    </div>
  )
}
