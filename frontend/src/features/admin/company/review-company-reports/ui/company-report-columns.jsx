import { CheckIcon, Undo2Icon, XIcon } from 'lucide-react'
import {
  COMPANY_REPORT_STATUS_LABELS,
  COMPANY_REPORT_STATUS_TONES,
} from '@/entities/company/company-report'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, Button, IconButton, TextLink } from '@/shared/ui/core'

/** Cột Excel của hàng chờ báo cáo công ty: chữ thuần, cùng nhãn với bảng. */
export const COMPANY_REPORT_EXPORT_COLUMNS = [
  { label: m.admin_report_csv_company(), value: (report) => report.company?.display_name },
  { key: 'reason_label', label: m.admin_report_csv_reason() },
  { key: 'section_title', label: m.admin_report_csv_section() },
  { key: 'detail', label: m.admin_report_csv_detail() },
  { key: 'reporter_email', label: m.admin_report_csv_reporter() },
  { label: m.admin_report_csv_status(), value: (report) => COMPANY_REPORT_STATUS_LABELS[report.status] || report.status },
  { key: 'created_at', label: m.admin_report_csv_created() },
  { key: 'resolved_by_email', label: m.admin_report_csv_resolver() },
  { key: 'resolved_at', label: m.admin_report_csv_resolved_at() },
  { key: 'resolution_note', label: m.admin_report_csv_note() },
]

/**
 * Cột của hàng chờ báo cáo công ty. `sortField` là field ordering gửi lên máy chủ;
 * `origin` giúp trang chi tiết công ty quay lại đúng bộ lọc.
 */
export function companyReportColumns({ origin, busy, onDecide, onFilterCompany }) {
  const decide = (report, action, label, Icon, props) => (
    <IconButton label={label} size="sm" variant="secondary" disabled={busy} onClick={() => onDecide(report, action)} {...props}>
      <Icon aria-hidden />
    </IconButton>
  )

  return [
    {
      key: 'company',
      title: 'Công ty',
      sortField: 'company_name',
      card: 'title',
      minWidth: 220,
      render: ({ company, public_id: publicId }) => (
        <div className="grid min-w-0 justify-items-start gap-0.5">
          <span className="flex flex-wrap items-center gap-1.5">
            <TextLink quiet className="font-semibold" state={{ origin }} to={`${adminPath(`/cong-ty/${company.public_id}`)}?tab=public-page`}>
              {company.display_name}
            </TextLink>
            {company.content_policy_hold && <Badge tone="danger">Đang tạm ẩn</Badge>}
          </span>
          <span className="font-mono text-[11px] text-fg-faint">{publicId}</span>
          {onFilterCompany && (
            <Button size="sm" variant="link" className="h-auto p-0 text-xs" onClick={() => onFilterCompany(company.public_id)}>
              Chỉ xem báo cáo của công ty này
            </Button>
          )}
        </div>
      ),
    },
    {
      key: 'reason',
      title: 'Báo cáo',
      sortField: 'reason',
      minWidth: 260,
      // Phần liên quan, mô tả và người báo cáo đi kèm lý do để bảng vừa màn 1280px.
      render: (report) => (
        <div className="grid min-w-0 max-w-[26rem] gap-0.5">
          <span className="font-medium">
            {report.reason_label}
            {report.section_title && <span className="font-normal text-fg-muted">{` · Phần: ${report.section_title}`}</span>}
          </span>
          <span className="line-clamp-2 whitespace-pre-wrap break-words text-[13px] text-fg-muted">
            {report.detail || 'Không có mô tả bổ sung'}
          </span>
          <span className="truncate text-xs text-fg-subtle" title={report.reporter_email}>{report.reporter_email || 'Tài khoản đã xóa'}</span>
        </div>
      ),
    },
    {
      key: 'status',
      title: 'Trạng thái',
      sortField: 'status',
      render: (report) => (
        <Badge tone={COMPANY_REPORT_STATUS_TONES[report.status]}>
          {COMPANY_REPORT_STATUS_LABELS[report.status] || report.status}
        </Badge>
      ),
    },
    {
      key: 'created_at', hideBelow: 'md',
      title: 'Báo cáo lúc',
      sortField: 'created_at',
      render: (report) => formatDateTime(report.created_at),
    },
    {
      key: 'actions',
      title: <span className="sr-only">Thao tác</span>,
      align: 'right',
      card: 'plain',
      // Báo cáo chờ thì kết luận; kết luận nào cũng gỡ được để báo cáo quay lại hàng chờ.
      render: (report) => (report.status === 'pending' ? (
        <div className="flex justify-end gap-1">
          {decide(report, 'uphold', 'Xác nhận vi phạm', CheckIcon, { danger: true })}
          {decide(report, 'dismiss', 'Bác bỏ báo cáo', XIcon)}
        </div>
      ) : decide(report, 'reverse', 'Gỡ kết luận', Undo2Icon)),
    },
  ]
}
