import { CheckIcon, EyeIcon, XIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Badge } from '@/shared/ui/core'
import RowActions from '@/shared/ui/data-table/RowActions'
import { Handler, Sla, Status, Subject } from './DataRequestCells'

/**
 * Cột bảng hàng chờ, gọn để vừa vùng nội dung cạnh menu mục của trang Bảo mật: người xử lý là
 * dòng phụ của trạng thái, thao tác chỉ còn icon. Cột dữ liệu sắp xếp phía server.
 */
export function dataRequestColumns({ onOpen, onDecide, busy }) {
  return [
    {
      key: 'subject',
      title: m.admin_privacy_col_subject(),
      sortField: 'account_email',
      card: 'title',
      minWidth: 200,
      render: (row) => <Subject row={row} />,
    },
    {
      key: 'kind',
      title: m.admin_privacy_col_kind_note(),
      sortField: 'kind',
      minWidth: 150,
      render: (row) => (
        <div className="grid max-w-[13rem] justify-items-start gap-1">
          <Badge tone={row.kind === 'erasure' ? 'danger' : 'info'}>{row.kind_label}</Badge>
          <span className="line-clamp-2 text-xs text-fg-muted" title={row.note || undefined}>{row.note || m.admin_privacy_no_note()}</span>
        </div>
      ),
    },
    { key: 'created_at', title: m.admin_privacy_col_sla(), sortField: 'created_at', render: (row) => <Sla row={row} /> },
    {
      key: 'status',
      title: m.admin_privacy_col_status(),
      sortField: 'status',
      render: (row) => (
        <div className="grid max-w-[13rem] gap-1">
          <Status row={row} />
          <Handler row={row} />
        </div>
      ),
    },
    {
      key: 'actions',
      align: 'right',
      card: 'plain',
      // Yêu cầu chờ: hai quyết định hiện trên dòng, "Xem chi tiết" vào menu ⋯.
      render: (row) => {
        const pending = row.status === 'pending'
        return (
          <RowActions
            busy={busy}
            items={[
              pending && { key: 'complete', iconOnly: true, variant: 'secondary', danger: row.kind === 'erasure', label: m.admin_privacy_complete(), icon: <CheckIcon aria-hidden />, disabled: busy, onSelect: () => onDecide(row, 'complete') },
              pending && { key: 'reject', iconOnly: true, variant: 'secondary', label: m.admin_privacy_reject(), icon: <XIcon aria-hidden />, disabled: busy, onSelect: () => onDecide(row, 'reject') },
              { key: 'view', iconOnly: true, label: m.admin_privacy_view_detail(), icon: <EyeIcon aria-hidden />, onSelect: () => onOpen(row) },
            ]}
          />
        )
      },
    },
  ]
}
