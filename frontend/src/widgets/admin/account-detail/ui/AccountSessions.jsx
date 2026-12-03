import { useQuery } from '@tanstack/react-query'
import { ChevronDownIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { adminAccountKeys, getAdminAccountSessions } from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { formatDateTime } from '@/shared/lib/date-time'
import { CountBadge, EmptyState, QueryState, StatusDot } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel } from '@/shared/ui/layout'

const COLUMNS = [
  {
    key: 'device_label',
    title: m.admin_security_col_device(),
    card: 'title',
    render: (row) => (
      <span className="grid gap-0.5">
        <strong className="font-semibold">{row.device_label || m.admin_security_unknown_device()}</strong>
        <span className="text-xs text-fg-muted">{[row.portal, row.auth_method].filter(Boolean).join(' · ')}</span>
      </span>
    ),
  },
  { key: 'ip_address', title: 'IP', render: (row) => <code className="text-xs">{row.ip_address || '—'}</code> },
  { key: 'last_seen_at', title: m.admin_security_col_last_seen(), render: (row) => formatDateTime(row.last_seen_at) },
  {
    key: 'status',
    title: m.admin_security_col_status(),
    render: (row) => (
      <StatusDot tone={row.revoked_at ? 'neutral' : 'success'}>
        {row.revoked_at ? m.admin_security_session_revoked() : m.admin_security_session_active()}
      </StatusDot>
    ),
  },
]

/** Danh sách phiên đăng nhập, thu gọn mặc định và chỉ tải khi mở. */
export default function AccountSessions({ publicId, count }) {
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const sessions = useQuery({
    queryKey: adminAccountKeys.sessions(publicId),
    queryFn: ({ signal }) => getAdminAccountSessions(publicId, { signal }),
    enabled: open,
  })

  return (
    <Panel flush>
      <h2 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          className="flex w-full items-center gap-2.5 rounded-xl px-4 py-3 text-left text-sm font-semibold text-fg hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
          onClick={() => setOpen((value) => !value)}
        >
          {m.admin_security_sessions_title()}
          <CountBadge count={count} muted />
          <ChevronDownIcon aria-hidden className={cx('ml-auto size-4 text-fg-muted transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
        </button>
      </h2>
      {open && (
        <div id={panelId} className="border-t border-line">
          <QueryState
            query={sessions}
            skeleton={<DataTable columns={COLUMNS} rows={[]} loading rowKey="id" />}
            empty={<EmptyState compact title={m.admin_security_sessions_empty()} />}
          >
            {(rows) => <DataTable columns={COLUMNS} rows={rows} rowKey="id" caption={m.admin_security_sessions_title()} />}
          </QueryState>
        </div>
      )}
    </Panel>
  )
}
