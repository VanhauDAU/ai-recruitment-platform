import { EyeIcon, FileTextIcon, InboxIcon, UsersIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { StatTiles } from '@/shared/ui/layout'

function conversionRate(summary) {
  if (!summary.job_views) return 0
  return Math.round(((summary.applications_total || 0) / summary.job_views) * 1000) / 10
}

/** Bốn chỉ số đầu bảng tin, mỗi ô một dòng phụ giải thích con số. */
export default function DashboardStats({ summary = {} }) {
  const items = [
    {
      key: 'jobs_active',
      label: m.employer_workspace_dash_active_jobs(),
      icon: <FileTextIcon aria-hidden />,
      count: formatNumber(summary.jobs_active || 0),
      hint: summary.jobs_hidden
        ? m.employer_workspace_dash_hidden_jobs({ count: summary.jobs_hidden })
        : m.employer_workspace_dash_unpublished_drafts({ count: summary.jobs_draft || 0 }),
    },
    {
      key: 'applications_total',
      label: m.employer_workspace_dash_total_applications(),
      icon: <UsersIcon aria-hidden />,
      count: formatNumber(summary.applications_total || 0),
      hint: m.employer_workspace_dash_new_applications_to_review({ count: summary.applications_new || 0 }),
    },
    {
      key: 'applications_new',
      label: m.employer_workspace_dash_new_applications_label(),
      icon: <InboxIcon aria-hidden />,
      count: formatNumber(summary.applications_new || 0),
      hint: m.employer_workspace_dash_shortlisted_interviewed({
        shortlisted: summary.applications_shortlisted || 0,
        interviewed: summary.applications_interviewed || 0,
      }),
    },
    {
      key: 'job_views',
      label: m.employer_workspace_dash_job_views(),
      icon: <EyeIcon aria-hidden />,
      count: formatNumber(summary.job_views || 0),
      hint: m.employer_workspace_dash_conversion_rate({ rate: formatNumber(conversionRate(summary)) }),
    },
  ]
  return <StatTiles items={items} ariaLabel={m.employer_workspace_dash_metrics()} />
}
