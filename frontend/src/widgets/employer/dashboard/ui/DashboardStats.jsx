import { CalendarClockIcon, FileTextIcon, InboxIcon, TrendingUpIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { StatTiles } from '@/shared/ui/layout'

function jobsHint(summary) {
  if (summary.jobs_expiring_soon) return m.employer_workspace_dash_expiring_jobs({ count: summary.jobs_expiring_soon })
  if (summary.jobs_hidden) return m.employer_workspace_dash_hidden_jobs({ count: summary.jobs_hidden })
  return m.employer_workspace_dash_unpublished_drafts({ count: summary.jobs_draft || 0 })
}

function weekHint(summary) {
  const change = (summary.applications_this_week || 0) - (summary.applications_last_week || 0)
  if (change > 0) return m.employer_workspace_dash_week_change_up({ count: formatNumber(change) })
  if (change < 0) return m.employer_workspace_dash_week_change_down({ count: formatNumber(-change) })
  return m.employer_workspace_dash_week_change_none()
}

/** Bốn chỉ số cần theo dõi hằng ngày, mỗi ô một dòng phụ nói việc cần làm hoặc xu hướng. */
export default function DashboardStats({ summary = {} }) {
  const items = [
    {
      key: 'jobs_active',
      label: m.employer_workspace_dash_active_jobs(),
      icon: <FileTextIcon aria-hidden />,
      count: formatNumber(summary.jobs_active || 0),
      hint: jobsHint(summary),
    },
    {
      key: 'applications_new',
      label: m.employer_workspace_dash_new_applications_label(),
      icon: <InboxIcon aria-hidden />,
      count: formatNumber(summary.applications_new || 0),
      hint: m.employer_workspace_dash_applications_of_total({ count: formatNumber(summary.applications_total || 0) }),
    },
    {
      key: 'applications_this_week',
      label: m.employer_workspace_dash_week_applications(),
      icon: <TrendingUpIcon aria-hidden />,
      count: formatNumber(summary.applications_this_week || 0),
      hint: weekHint(summary),
    },
    {
      key: 'interviews_upcoming',
      label: m.employer_workspace_dash_upcoming_interviews(),
      icon: <CalendarClockIcon aria-hidden />,
      count: formatNumber(summary.interviews_upcoming || 0),
      hint: m.employer_workspace_dash_interviews_today({ count: formatNumber(summary.interviews_today || 0) }),
    },
  ]
  return <StatTiles items={items} ariaLabel={m.employer_workspace_dash_metrics()} />
}
