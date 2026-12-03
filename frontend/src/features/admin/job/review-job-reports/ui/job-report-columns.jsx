import { jobDetailPath } from '@/entities/job/job'
import { JOB_REPORT_STATUS_LABELS } from '@/entities/job/job-report'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, TextLink } from '@/shared/ui/core'
import { ReportActions } from './JobReportCells'

const STATUS_TONES = { pending: 'warning', upheld: 'danger', dismissed: 'success' }

/** Cột Excel của hàng chờ báo cáo tin: chữ thuần, cùng nhãn với bảng. */
export const JOB_REPORT_EXPORT_COLUMNS = [
  { key: 'job_title', label: m.admin_report_csv_job() },
  { key: 'company_name', label: m.admin_report_csv_company() },
  { key: 'reason_label', label: m.admin_report_csv_reason() },
  { key: 'detail', label: m.admin_report_csv_detail() },
  { key: 'reporter_email', label: m.admin_report_csv_reporter() },
  { label: m.admin_report_csv_status(), value: (report) => JOB_REPORT_STATUS_LABELS[report.status] || report.status },
  { key: 'created_at', label: m.admin_report_csv_created() },
  { key: 'resolved_by_email', label: m.admin_report_csv_resolver() },
  { key: 'resolved_at', label: m.admin_report_csv_resolved_at() },
  { key: 'resolution_note', label: m.admin_report_csv_note() },
]

/**
 * Cột hàng chờ báo cáo tin, gọn để vừa màn 1280px: công ty là dòng phụ của ô tin, người báo cáo
 * là dòng phụ của ô báo cáo. Các cột còn lại sắp xếp phía server theo `ordering` backend nhận.
 */
export function jobReportColumns({ onDecide, busy }) {
  return [
    {
      key: 'job_title',
      title: 'Tin tuyển dụng',
      sortField: 'job_title',
      card: 'title',
      minWidth: 200,
      render: (report) => (
        <div className="min-w-0 max-w-[18rem]">
          <TextLink
            quiet
            className="line-clamp-2 font-semibold"
            href={jobDetailPath({ slug: report.job_slug, brand_slug: report.brand_slug })}
            rel="noreferrer"
            target="_blank"
          >
            {report.job_title}
          </TextLink>
          <p className="m-0 mt-0.5 truncate text-xs text-fg-muted" title={report.company_name}>{report.company_name}</p>
        </div>
      ),
    },
    {
      key: 'reason',
      title: 'Báo cáo',
      sortField: 'reason',
      minWidth: 220,
      render: (report) => (
        <div className="min-w-0 max-w-[26rem]">
          <p className="m-0 font-medium">{report.reason_label}</p>
          <p className="m-0 line-clamp-2 whitespace-pre-wrap break-words text-[13px] text-fg-muted">
            {report.detail || 'Không có mô tả bổ sung'}
          </p>
          <p className="m-0 mt-0.5 truncate text-xs text-fg-subtle" title={report.reporter_email}>
            {report.reporter_email || 'Tài khoản đã xóa'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      title: 'Trạng thái',
      sortField: 'status',
      render: (report) => (
        <Badge tone={STATUS_TONES[report.status]}>{JOB_REPORT_STATUS_LABELS[report.status] || report.status}</Badge>
      ),
    },
    { key: 'created_at', hideBelow: 'md', title: 'Báo cáo lúc', sortField: 'created_at', render: (report) => formatDateTime(report.created_at) },
    {
      key: 'actions',
      title: <span className="sr-only">Thao tác</span>,
      align: 'right',
      card: 'plain',
      render: (report) => <ReportActions report={report} onDecide={onDecide} busy={busy} />,
    },
  ]
}
