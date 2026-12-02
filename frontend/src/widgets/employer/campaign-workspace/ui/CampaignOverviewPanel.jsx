import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CalendarX, CircleCheck, EyeOff, FileCheck, ShieldCheck, TrendingUp, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { campaignKeys, getCampaignJobPerformance } from '@/entities/campaign/campaign'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import HelpTip from '@/shared/ui/HelpTip'
import { CountBadge, EmptyState, QueryState, Segmented, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { CAMPAIGN_FUNNEL_STAGES, CAMPAIGN_PERFORMANCE_METRICS, explainLabel, RANGE_OPTIONS } from './campaign-overview-options'
import CampaignPerformanceChart from './CampaignPerformanceChart'
import MetricTiles from './MetricTiles'

const number = (value) => Number(value) || 0
const metricValue = (metric, summary) => {
  const value = summary?.[metric.key]
  if (value == null || value === '') return '—'
  return metric.rate ? `${formatNumber(value)}%` : formatNumber(value)
}

function Performance({ campaign }) {
  const [days, setDays] = useState(7)
  const query = useQuery({
    queryKey: campaignKeys.jobPerformance(campaign.public_id, days),
    queryFn: () => getCampaignJobPerformance(campaign.public_id, days),
  })
  return (
    <Panel
      className="xl:col-span-2"
      title={m.employer_campaign_overview_performance_title()}
      description={m.employer_campaign_overview_performance_description()}
      actions={(
        <Segmented
          size="sm"
          aria-label={m.employer_campaign_overview_range_aria()}
          value={days}
          onChange={setDays}
          options={RANGE_OPTIONS.map((option) => ({ value: option.value, label: option.label() }))}
        />
      )}
    >
      <QueryState query={query} skeleton={<SkeletonText lines={6} />} errorTitle={m.employer_campaign_overview_performance_error()} isEmpty={() => false}>
        {(performance) => (
          <div className="flex flex-col gap-4">
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {CAMPAIGN_PERFORMANCE_METRICS.map((metric) => (
                <div key={metric.key} className="rounded-lg bg-subtle px-3 py-2.5">
                  <dt className="text-xs text-fg-muted">
                    {metric.label()}
                    <HelpTip label={explainLabel(metric.label())}>{metric.help()}</HelpTip>
                  </dt>
                  <dd className="mt-0.5 text-lg font-semibold text-fg tabular-nums">{metricValue(metric, performance.summary)}</dd>
                </div>
              ))}
            </dl>
            <CampaignPerformanceChart data={performance.daily || []} />
            <p className="flex items-start gap-2 text-xs text-fg-subtle">
              <ShieldCheck aria-hidden className="mt-0.5 size-3.5 shrink-0 text-brand-strong" />
              {m.employer_campaign_overview_privacy_note()}
            </p>
          </div>
        )}
      </QueryState>
    </Panel>
  )
}

function Todo({ campaign, report }) {
  const items = [
    {
      key: 'cv',
      count: number(report.unviewed_count ?? campaign.unviewed_count),
      label: m.employer_campaign_overview_unviewed_cv(),
      helper: m.employer_campaign_overview_unviewed_cv_helper(),
      icon: <Users aria-hidden />,
      to: '?active_tab=apply_cv',
      tone: 'bg-warning-soft text-warning',
    },
    {
      key: 'jobs',
      count: number(campaign.expired_job_count),
      label: m.employer_campaign_overview_expired_jobs(),
      helper: m.employer_campaign_overview_expired_jobs_helper(),
      icon: <CalendarX aria-hidden />,
      to: '?active_tab=job',
      tone: 'bg-danger-soft text-danger',
    },
  ].filter((item) => item.count > 0)
  const total = items.reduce((sum, item) => sum + item.count, 0)
  return (
    <Panel
      title={m.employer_campaign_overview_todo_title()}
      description={m.employer_campaign_overview_todo_description()}
      actions={<CountBadge count={total} />}
    >
      {items.length ? (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.key}>
              <Link to={item.to} className="group flex items-center gap-3 rounded-lg border border-line p-3 !text-fg transition-colors hover:border-brand hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand">
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg [&>svg]:size-4 ${item.tone}`}>{item.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{item.label}</span>
                  <span className="block text-xs text-fg-subtle">{item.helper}</span>
                </span>
                <strong className="text-base tabular-nums">{formatNumber(item.count)}</strong>
                <ArrowRight aria-hidden className="size-4 text-fg-faint transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          compact
          icon={<CircleCheck className="text-success" />}
          title={m.employer_campaign_overview_all_good()}
          description={m.employer_campaign_overview_all_good_description()}
        />
      )}
    </Panel>
  )
}

function Distribution({ report, loading }) {
  const funnel = report.funnel || {}
  const items = CAMPAIGN_FUNNEL_STAGES.map((stage) => ({ ...stage, value: number(funnel[stage.key]) }))
  const total = items.reduce((sum, item) => sum + item.value, 0)
  return (
    <Panel className="xl:col-span-2" title={m.employer_campaign_overview_distribution_title()} description={m.employer_campaign_overview_distribution_description()}>
      {loading && !report.funnel ? <SkeletonText lines={3} /> : total > 0 ? (
        <div className="flex flex-col gap-4">
          <div role="img" aria-label={m.employer_campaign_overview_distribution_aria({ count: formatNumber(total) })} className="flex h-3 overflow-hidden rounded-full bg-subtle">
            {items.filter((item) => item.value > 0).map((item) => (
              <span
                key={item.key}
                title={`${item.label()}: ${formatNumber(item.value)}`}
                className="h-full min-w-1 border-r-2 border-surface last:border-r-0"
                style={{ width: `${(item.value / total) * 100}%`, backgroundColor: item.color }}
              />
            ))}
          </div>
          <ul className="grid grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-3">
            {items.map((item) => (
              <li key={item.key} className="flex min-w-0 items-center gap-2">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="min-w-0 flex-1 truncate text-xs text-fg-muted">{item.label()}</span>
                <strong className="text-sm tabular-nums">{formatNumber(item.value)}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : <EmptyState compact icon={<Users />} title={m.employer_campaign_overview_distribution_empty()} />}
    </Panel>
  )
}

function JobStates({ campaign, report }) {
  const total = report.jobs?.total ?? campaign.job_count
  const items = [
    { key: 'active', label: m.employer_campaign_jobs_status_active(), value: report.jobs?.active ?? campaign.active_job_count, color: 'var(--ds-success)' },
    { key: 'draft', label: m.employer_campaign_overview_job_draft(), value: report.jobs?.draft ?? campaign.draft_job_count, color: 'var(--ds-fg-faint)' },
    { key: 'expired', label: m.employer_campaign_jobs_expired(), value: report.jobs?.expired ?? campaign.expired_job_count, color: 'var(--ds-warning)' },
    { key: 'closed', label: m.employer_campaign_jobs_status_closed(), value: report.jobs?.closed ?? campaign.closed_job_count, color: 'var(--ds-progress)' },
  ]
  return (
    <Panel title={m.employer_campaign_overview_job_status_title()} description={m.employer_campaign_jobs_in_campaign({ count: formatNumber(total, { fallback: '0' }) })}>
      <dl className="grid grid-cols-2 gap-2">
        {items.map((item) => (
          <div key={item.key} className="rounded-lg bg-subtle px-3 py-2.5">
            <dt className="flex items-center gap-2 text-xs text-fg-muted">
              <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label}
            </dt>
            <dd className="mt-1 text-lg font-semibold tabular-nums">{formatNumber(item.value, { fallback: '0' })}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}

/** Tab Tổng quan: dải chỉ số, hiệu quả theo ngày, việc cần làm, phân bổ hồ sơ, trạng thái tin. */
export default function CampaignOverviewPanel({ campaign, report, reportLoading = false }) {
  const totalJobs = report.jobs?.total ?? campaign.job_count
  return (
    <div className="flex flex-col gap-4">
      <MetricTiles
        items={[
          {
            key: 'candidates',
            icon: <Users aria-hidden />,
            label: m.employer_campaign_overview_unique_candidates(),
            value: formatNumber(report.candidate_count ?? campaign.candidate_count),
            hint: m.employer_campaign_overview_unique_candidates_hint(),
            help: m.employer_campaign_overview_unique_candidates_help(),
          },
          {
            key: 'applications',
            icon: <FileCheck aria-hidden />,
            label: m.employer_campaign_overview_applications(),
            value: formatNumber(report.application_pair_count ?? campaign.application_pair_count
              ?? report.application_submission_count ?? campaign.application_submission_count ?? campaign.application_count),
            hint: m.employer_campaign_overview_applications_hint(),
            help: m.employer_campaign_overview_applications_help(),
          },
          {
            key: 'unviewed',
            icon: <EyeOff aria-hidden />,
            label: m.employer_campaign_overview_new_unviewed(),
            value: formatNumber(report.unviewed_count ?? campaign.unviewed_count),
            hint: m.employer_campaign_overview_new_unviewed_hint(),
          },
          {
            key: 'active-jobs',
            icon: <TrendingUp aria-hidden />,
            label: m.employer_campaign_overview_active_jobs(),
            value: formatNumber(report.jobs?.active ?? campaign.active_job_count),
            hint: m.employer_campaign_jobs_in_campaign({ count: formatNumber(totalJobs, { fallback: '0' }) }),
          },
          {
            key: 'hired',
            icon: <CircleCheck aria-hidden />,
            label: m.employer_campaign_overview_hired(),
            value: formatNumber(report.accepted_count ?? campaign.accepted_count),
            hint: m.employer_campaign_overview_hired_hint(),
            help: m.employer_campaign_overview_hired_help(),
          },
        ]}
      />
      <div className="grid items-start gap-4 xl:grid-cols-3">
        <Performance campaign={campaign} />
        <Todo campaign={campaign} report={report} />
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-3">
        <Distribution report={report} loading={reportLoading} />
        <JobStates campaign={campaign} report={report} />
      </div>
    </div>
  )
}
