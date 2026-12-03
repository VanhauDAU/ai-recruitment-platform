import { CheckIcon, Undo2Icon, XIcon } from 'lucide-react'
import {
  COMPANY_REPORT_STATUS_LABELS,
  COMPANY_REPORT_STATUS_TONES,
} from '@/entities/company/company-report'
import { adminPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, Button, IconButton, TextLink } from '@/shared/ui/core'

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
      title: 'Lý do',
      sortField: 'reason',
      minWidth: 180,
      // Phần liên quan không phải field sắp xếp của máy chủ nên đi kèm lý do
      // thay vì thành một cột dữ liệu không có sorter.
      render: (report) => (
        <div className="grid gap-0.5">
          <span className="font-medium">{report.reason_label}</span>
          {report.section_title && <span className="text-xs text-fg-muted">{`Phần: ${report.section_title}`}</span>}
        </div>
      ),
    },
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
      render: (report) => <span className="break-all">{report.reporter_email || 'Tài khoản đã xóa'}</span>,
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
      key: 'created_at',
      title: 'Thời điểm báo cáo',
      sortField: 'created_at',
      render: (report) => formatDateTime(report.created_at),
    },
    {
      key: 'actions',
      title: 'Thao tác',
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
