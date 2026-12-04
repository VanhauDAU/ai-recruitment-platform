// Ô của bảng hiệu quả từng tin (tab Tin tuyển dụng).
import { ChartLine, ExternalLink, PenLine } from 'lucide-react'
import { employerJobPath, jobDetailPath } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { useCurrentUrl } from '@/shared/hooks/use-current-url'
import { formatNumber } from '@/shared/lib/format'
import { withReturnUrl } from '@/shared/lib/return-url'
import { Badge, Tooltip } from '@/shared/ui/core'
import RowActions from '@/shared/ui/data-table/RowActions'
import { JOB_STATUS, untitled } from './job-report'

export function JobStatus({ job, campaignPaused }) {
  if (job.status === 'active' && job.visibility_held) {
    return <Tooltip content={m.employer_campaign_jobs_held_tooltip()}><Badge tone="danger" tabIndex={0}>{m.employer_campaign_jobs_hidden()}</Badge></Tooltip>
  }
  if (job.is_expired) return <Badge tone="warning">{m.employer_campaign_jobs_expired()}</Badge>
  if (campaignPaused && job.status === 'active') {
    return (
      <Tooltip content={m.employer_campaign_jobs_paused_tooltip()}>
        <Badge tone="warning" tabIndex={0}>
          <span className="sr-only">{m.employer_campaign_jobs_hidden_by_campaign()}</span>
          <span aria-hidden>{m.employer_campaign_jobs_hidden()}</span>
        </Badge>
      </Tooltip>
    )
  }
  const status = JOB_STATUS[job.status] || { label: () => job.status, tone: 'neutral' }
  return <Badge tone={status.tone}>{status.label()}</Badge>
}

export function Metric({ job, value }) {
  if (!job.available) {
    return <Tooltip content={m.employer_campaign_jobs_no_tracking()}><span tabIndex={0} className="text-fg-subtle">—</span></Tooltip>
  }
  return formatNumber(value)
}

export function JobActions({ job, campaignPaused, selected, onViewReport }) {
  const here = useCurrentUrl()
  const title = untitled(job)
  const canView = job.status === 'active' && Boolean(job.slug) && !campaignPaused && !job.visibility_held
  const hiddenReason = canView ? undefined : campaignPaused ? m.employer_campaign_paused_title() : m.employer_campaign_jobs_not_public()
  return (
    <RowActions
      label={m.employer_job_list_more_actions({ title })}
      items={[
        {
          key: 'report',
          variant: selected ? 'primary' : 'secondary',
          label: selected ? m.employer_campaign_jobs_viewing() : m.employer_campaign_jobs_view_report(),
          icon: <ChartLine aria-hidden />,
          attrs: { 'aria-label': m.employer_campaign_jobs_view_report_aria({ title }), 'aria-pressed': selected },
          onSelect: () => onViewReport(job),
        },
        !job.visibility_held && {
          key: 'edit',
          iconOnly: true,
          label: m.employer_campaign_jobs_edit_aria({ title }),
          icon: <PenLine aria-hidden />,
          to: withReturnUrl(employerJobPath(job.public_id, '/chinh-sua'), here),
        },
        {
          key: 'public',
          label: m.employer_campaign_jobs_view_public(),
          icon: <ExternalLink aria-hidden />,
          ...(canView ? { href: jobDetailPath(job) } : { disabled: true, description: hiddenReason }),
          attrs: { 'aria-label': m.employer_campaign_jobs_view_public_aria({ title }), title: hiddenReason },
        },
      ]}
    />
  )
}

