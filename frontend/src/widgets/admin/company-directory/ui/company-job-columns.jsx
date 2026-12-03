import {
  adminJobStatusMeta,
  formatAdminJobDate,
  formatAdminJobDateTime,
} from '@/entities/job/admin-job'
import { adminPath } from '@/shared/config/portals'
import { Badge, TextLink } from '@/shared/ui/core'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'

const count = (key) => (job) => job[key] || 0

/** Cột tin tuyển dụng của một công ty; `sortField` là field ordering của API quản trị tin. */
export function companyJobColumns({ origin }) {
  return [
    {
      key: 'title',
      title: 'Tin tuyển dụng',
      sortField: 'title',
      card: 'title',
      minWidth: 240,
      render: (job) => (
        <div className="grid min-w-0 justify-items-start gap-1">
          <TextLink quiet className="max-w-full truncate font-semibold" to={adminPath(`/duyet-tin/${job.public_id}`)} state={{ origin }}>
            {job.title}
          </TextLink>
          <CodeBadge code={job.code} />
        </div>
      ),
    },
    {
      key: 'employer',
      title: 'Nhà tuyển dụng',
      sortField: 'employer',
      minWidth: 180,
      render: (job) => (
        <div className="grid min-w-0">
          <span className="truncate font-medium">{job.employer_name}</span>
          <span className="truncate text-xs text-fg-muted">{job.employer_email}</span>
        </div>
      ),
    },
    {
      key: 'status',
      title: 'Trạng thái',
      sortField: 'status',
      render: (job) => (
        <div className="flex flex-wrap gap-1">
          <Badge tone={job.status === 'active' ? 'success' : 'neutral'}>{job.status_label || adminJobStatusMeta(job).label}</Badge>
          {job.is_expired && <Badge tone="warning">Quá hạn</Badge>}
          {(job.policy_hold || job.moderation_hold) && <Badge tone="danger">Tạm giữ</Badge>}
        </div>
      ),
    },
    { key: 'deadline', title: 'Hạn nhận hồ sơ', sortField: 'deadline', render: (job) => formatAdminJobDate(job.deadline) },
    { key: 'created_at', title: 'Tạo lúc', sortField: 'created_at', render: (job) => formatAdminJobDateTime(job.created_at) },
    { key: 'submitted_at', title: 'Đăng lần đầu lúc', sortField: 'submitted_at', render: (job) => formatAdminJobDateTime(job.submitted_at) },
    { key: 'application_count', title: 'Ứng tuyển', sortField: 'application_count', align: 'right', render: count('application_count') },
    { key: 'view_count', title: 'Lượt xem', sortField: 'view_count', align: 'right', render: count('view_count') },
    {
      key: 'pending_reports',
      title: 'Báo cáo chờ',
      sortField: 'pending_reports',
      align: 'right',
      render: (job) => <span className={job.pending_report_count ? 'font-semibold text-danger' : 'text-fg-muted'}>{job.pending_report_count || 0}</span>,
    },
    { key: 'updated_at', title: 'Cập nhật lúc', sortField: 'updated_at', render: (job) => formatAdminJobDateTime(job.updated_at) },
  ]
}
