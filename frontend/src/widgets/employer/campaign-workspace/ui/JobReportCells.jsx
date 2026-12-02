// Ô của bảng hiệu quả từng tin (tab Tin tuyển dụng).
import { ChartLine, ExternalLink, PenLine } from 'lucide-react'
import { Link } from 'react-router'
import { jobDetailPath } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatNumber } from '@/shared/lib/format'
import { Badge, Button, buttonClass, IconButton, Tooltip } from '@/shared/ui/core'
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
  const canView = job.status === 'active' && Boolean(job.slug) && !campaignPaused && !job.visibility_held
  const viewLabel = m.employer_campaign_jobs_view_public_aria({ title: untitled(job) })
  return (
    <div className="flex items-center justify-end gap-1">
      <Button
        size="sm"
        variant={selected ? 'primary' : 'secondary'}
        icon={<ChartLine aria-hidden />}
        aria-label={m.employer_campaign_jobs_view_report_aria({ title: untitled(job) })}
        aria-pressed={selected}
        onClick={() => onViewReport(job)}
      >
        {selected ? m.employer_campaign_jobs_viewing() : m.employer_campaign_jobs_view_report()}
      </Button>
      {canView ? (
        <a
          href={jobDetailPath(job)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={viewLabel}
          title={m.employer_campaign_jobs_view_public()}
          className={buttonClass({ variant: 'ghost', size: 'sm', iconOnly: true })}
        >
          <ExternalLink aria-hidden />
        </a>
      ) : (
        <IconButton size="sm" disabled label={viewLabel} title={campaignPaused ? m.employer_campaign_paused_title() : m.employer_campaign_jobs_not_public()}>
          <ExternalLink aria-hidden />
        </IconButton>
      )}
      {!job.visibility_held && (
        <Link
          to={employerAppPath(`/tin-tuyen-dung/${job.public_id}/chinh-sua`)}
          aria-label={m.employer_campaign_jobs_edit_aria({ title: untitled(job) })}
          title={m.employer_campaign_jobs_edit()}
          className={buttonClass({ variant: 'ghost', size: 'sm', iconOnly: true })}
        >
          <PenLine aria-hidden />
        </Link>
      )}
    </div>
  )
}

