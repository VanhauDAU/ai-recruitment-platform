import { CheckIcon, EyeIcon, XIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Badge, Button, IconButton } from '@/shared/ui/core'
import { Handler, Sla, Status, Subject } from './DataRequestCells'

/** Cột bảng hàng chờ; mọi cột dữ liệu sắp xếp phía server theo field backend cho phép. */
export function dataRequestColumns({ onOpen, onDecide, busy }) {
  return [
    {
      key: 'subject',
      title: m.admin_privacy_col_subject(),
      sortField: 'account_email',
      card: 'title',
      minWidth: 240,
      render: (row) => <Subject row={row} />,
    },
    {
      key: 'kind',
      title: m.admin_privacy_col_kind_note(),
      sortField: 'kind',
      minWidth: 180,
      render: (row) => (
        <div className="grid justify-items-start gap-1">
          <Badge tone={row.kind === 'erasure' ? 'danger' : 'info'}>{row.kind_label}</Badge>
          <span className="line-clamp-2 text-xs text-fg-muted" title={row.note || undefined}>{row.note || m.admin_privacy_no_note()}</span>
        </div>
      ),
    },
    { key: 'created_at', title: m.admin_privacy_col_sla(), sortField: 'created_at', render: (row) => <Sla row={row} /> },
    { key: 'status', title: m.admin_privacy_col_status(), sortField: 'status', render: (row) => <Status row={row} /> },
    { key: 'handled_at', title: m.admin_privacy_col_handler(), sortField: 'handled_at', render: (row) => <Handler row={row} /> },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (row) => (
        <div className="flex justify-end gap-1 whitespace-nowrap">
          <Button size="sm" icon={<EyeIcon aria-hidden />} onClick={() => onOpen(row)}>{m.admin_privacy_view_detail()}</Button>
          {row.status === 'pending' && (
            <>
              <IconButton size="sm" variant="secondary" danger={row.kind === 'erasure'} label={m.admin_privacy_complete()} disabled={busy} onClick={() => onDecide(row, 'complete')}>
                <CheckIcon aria-hidden />
              </IconButton>
              <IconButton size="sm" variant="secondary" label={m.admin_privacy_reject()} disabled={busy} onClick={() => onDecide(row, 'reject')}>
                <XIcon aria-hidden />
              </IconButton>
            </>
          )}
        </div>
      ),
    },
  ]
}
