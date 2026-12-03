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
  <div className="flex min-w-0 flex-col whitespace-nowrap">
    <span className={cx('font-medium', danger && 'text-danger')}>{main}</span>
    {sub && <span className="text-xs text-fg-muted">{sub}</span>}
  </div>
)

export const adminJobDetailPath = (job) => adminPath(`/duyet-tin/${job.public_id}`)

/**
 * Cột bảng tin của quản trị, đủ gọn để vừa vùng nội dung ở màn 1280px: công ty và người đăng là
 * dòng phụ của ô tin, ngày đăng lần đầu là dòng phụ của ngày tạo. `sortField` là `ordering`
 * backend nhận. `origin` (nơi quay về) đi theo state khi mở chi tiết.
 */
export function adminJobColumns({ openJob, origin }) {
  return [
    {
      key: 'title',
      title: m.admin_job_list_col_job(),
      sortField: 'title',
      card: 'title',
      minWidth: 240,
      render: (job) => (
        <div className="flex min-w-0 max-w-[18rem] flex-col items-start gap-1">
          <TextLink to={adminJobDetailPath(job)} state={{ origin }} quiet className="line-clamp-2 font-semibold">{job.title}</TextLink>
          <span className="flex w-full min-w-0 items-center gap-1.5 text-xs text-fg-muted">
            <CodeBadge code={job.code} />
            <span className="truncate" title={[job.company_name, job.employer_name, job.employer_email].filter(Boolean).join(' · ')}>
              {[job.company_name, job.employer_name].filter(Boolean).join(' · ')}
            </span>
          </span>
        </div>
      ),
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
      key: 'pending_reports', hideBelow: 'md',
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
    {
      key: 'created_at', hideBelow: 'md',
      title: m.admin_job_list_col_created(),
      sortField: 'created_at',
      render: (job) => (
        <div title={formatAdminJobDateTime(job.created_at)}>
          {twoLines(formatAdminJobDate(job.created_at), job.submitted_at && m.admin_job_list_first_posted({ date: formatAdminJobDate(job.submitted_at) }))}
        </div>
      ),
    },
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
