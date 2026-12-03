import { ExternalLinkIcon, EyeIcon } from 'lucide-react'
import { adminJobStatusMeta, formatAdminJobDate, formatAdminJobDateTime } from '@/entities/job/admin-job'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { cx } from '@/shared/lib/cx'
import { formatNumber } from '@/shared/lib/format'
import { Badge, buttonClass, IconButton, TextLink } from '@/shared/ui/core'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { adminJobStatusTone } from '../model/detail-presentation'

const count = (value) => formatNumber(value || 0)

// Ô hai dòng: giá trị chính và chú thích nhỏ bên dưới.
const twoLines = (main, sub, danger = false) => (
  <div className="flex min-w-0 flex-col">
    <span className={cx('font-medium', danger && 'text-danger')}>{main}</span>
    {sub && <span className="text-xs text-fg-muted">{sub}</span>}
  </div>
)

export const adminJobDetailPath = (job) => adminPath(`/duyet-tin/${job.public_id}`)

/**
 * Cột bảng tin của quản trị; `sortField` là `ordering` backend nhận (`company`, `employer`,
 * `pending_reports`…). `origin` (nơi quay về) đi theo state khi mở chi tiết.
 */
export function adminJobColumns({ openJob, origin }) {
  return [
    {
      key: 'title',
      title: m.admin_job_list_col_job(),
      sortField: 'title',
      card: 'title',
      minWidth: 220,
      render: (job) => (
        <div className="flex min-w-0 flex-col items-start gap-1">
          <TextLink to={adminJobDetailPath(job)} state={{ origin }} quiet className="font-semibold">{job.title}</TextLink>
          <CodeBadge code={job.code} />
        </div>
      ),
    },
    { key: 'company', title: m.admin_job_list_csv_company(), sortField: 'company', minWidth: 150, render: (job) => job.company_name },
    {
      key: 'employer',
      title: m.admin_job_list_col_employer(),
      sortField: 'employer',
      minWidth: 160,
      render: (job) => twoLines(job.employer_name, job.employer_email),
    },
    {
      key: 'status',
      title: m.admin_job_list_col_status(),
      sortField: 'status',
      render: (job) => (
        <div className="flex flex-wrap gap-1">
          <Badge tone={adminJobStatusTone(job)}>{job.status_label || adminJobStatusMeta(job).label}</Badge>
          {job.is_expired && <Badge tone="warning">{m.admin_job_list_expired_pill()}</Badge>}
          {(job.policy_hold || job.moderation_hold) && <Badge tone="danger">{m.admin_job_list_held_pill()}</Badge>}
        </div>
      ),
    },
    {
      key: 'pending_reports',
      title: m.admin_job_list_col_signals(),
      sortField: 'pending_reports',
      render: (job) => twoLines(
        m.admin_job_list_pending_reports({ count: count(job.pending_report_count) }),
        m.admin_job_list_published_jobs({ count: count(job.published_job_count) }),
        Number(job.pending_report_count) > 0,
      ),
    },
    {
      key: 'application_count',
      title: m.admin_job_list_col_applications(),
      sortField: 'application_count',
      render: (job) => twoLines(count(job.application_count), m.admin_job_list_views({ count: count(job.view_count) })),
    },
    {
      key: 'deadline',
      title: m.admin_job_list_col_deadline(),
      sortField: 'deadline',
      render: (job) => twoLines(formatAdminJobDate(job.deadline), job.is_expired && m.admin_job_list_deadline_passed(), job.is_expired),
    },
    { key: 'created_at', title: m.admin_job_list_csv_created(), sortField: 'created_at', render: (job) => formatAdminJobDateTime(job.created_at) },
    { key: 'submitted_at', title: m.admin_job_list_csv_submitted(), sortField: 'submitted_at', render: (job) => formatAdminJobDateTime(job.submitted_at) },
    {
      key: 'actions',
      title: <span className="sr-only">{m.admin_job_list_col_actions()}</span>,
      align: 'right',
      card: 'plain',
      render: (job) => (
        <div className="flex justify-end gap-1">
          <IconButton size="sm" label={m.admin_job_list_view_detail()} onClick={() => openJob(job)}>
            <EyeIcon aria-hidden />
          </IconButton>
          {job.is_publicly_visible && job.slug && (
            <a
              href={`/viec-lam/${job.slug}`}
              target="_blank"
              rel="noreferrer"
              aria-label={m.admin_job_list_public_aria()}
              title={m.admin_job_list_public()}
              className={buttonClass({ variant: 'ghost', size: 'sm', iconOnly: true })}
            >
              <ExternalLinkIcon aria-hidden />
            </a>
          )}
        </div>
      ),
    },
  ]
}
