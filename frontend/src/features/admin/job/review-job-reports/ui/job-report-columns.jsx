import { jobDetailPath } from '@/entities/job/job'
import { JOB_REPORT_STATUS_LABELS } from '@/entities/job/job-report'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, TextLink } from '@/shared/ui/core'
import { ReportActions } from './JobReportCells'

const STATUS_TONES = { pending: 'warning', upheld: 'danger', dismissed: 'success' }

/** Mọi cột dữ liệu sắp xếp phía server theo `ordering` backend nhận. */
export function jobReportColumns({ onDecide, busy }) {
  return [
    {
      key: 'job_title',
      title: 'Tin tuyển dụng',
      sortField: 'job_title',
      card: 'title',
      minWidth: 220,
      render: (report) => (
        <div className="min-w-0">
          <TextLink
            quiet
            className="font-semibold"
            href={jobDetailPath({ slug: report.job_slug, brand_slug: report.brand_slug })}
            rel="noreferrer"
            target="_blank"
          >
            {report.job_title}
          </TextLink>
          <p className="m-0 mt-0.5 font-mono text-xs text-fg-faint">{report.public_id}</p>
        </div>
      ),
    },
    { key: 'company_name', title: 'Công ty', sortField: 'company_name', minWidth: 160 },
    { key: 'reason', title: 'Lý do', sortField: 'reason', minWidth: 160, render: (report) => report.reason_label },
    {
      key: 'detail',
      title: 'Mô tả',
      sortField: 'detail',
      minWidth: 220,
      render: (report) => (
        <span className="line-clamp-3 whitespace-pre-wrap break-words text-fg-muted">
          {report.detail || 'Không có mô tả bổ sung'}
        </span>
      ),
    },
    {
      key: 'reporter_email',
      title: 'Người báo cáo',
      sortField: 'reporter_email',
      minWidth: 180,
      render: (report) => <span className="break-all">{report.reporter_email || 'Tài khoản đã xóa'}</span>,
    },
    {
      key: 'status',
      title: 'Trạng thái',
      sortField: 'status',
      render: (report) => (
        <Badge tone={STATUS_TONES[report.status]}>{JOB_REPORT_STATUS_LABELS[report.status] || report.status}</Badge>
      ),
    },
    { key: 'created_at', title: 'Thời điểm báo cáo', sortField: 'created_at', render: (report) => formatDateTime(report.created_at) },
    {
      key: 'actions',
      title: <span className="sr-only">Thao tác</span>,
      align: 'right',
      card: 'plain',
      render: (report) => <ReportActions report={report} onDecide={onDecide} busy={busy} />,
    },
  ]
}
