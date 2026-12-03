import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { HistoryIcon, MonitorSmartphoneIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminAccessKeys,
  auditActionLabel,
  auditSourceLabel,
  AUDIT_ACTION_LABELS,
  getAdminAuditLogs,
  useAdminAccess,
} from '@/entities/account/admin-access'
import { useSession } from '@/entities/account/session'
import { groupSessions, listSessionHistory, sessionManagementKeys } from '@/features/common/account/session-management'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, EmptyState, Pagination, QueryState, Select, Switch } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'

const PAGE_SIZE = 10
const ACTION_OPTIONS = [
  { value: '', label: 'Tất cả thao tác' },
  ...Object.keys(AUDIT_ACTION_LABELS).map((code) => ({ value: code, label: auditActionLabel(code) })),
]

function sessionStatus(session) {
  if (session.current) return <Badge tone="success">Thiết bị này</Badge>
  return session.revoked_at ? <Badge>Đã đăng xuất</Badge> : <Badge tone="info">Đang hoạt động</Badge>
}

// Lịch sử đăng nhập trả về một lần (không phân trang) nên sắp xếp ngay trên trình duyệt.
const HISTORY_SORT_VALUES = {
  device_label: (row) => row.device_label || '',
  ip_address: (row) => row.ip_address || '',
  last_seen_at: (row) => row.last_seen_at || '',
  status: (row) => (row.current ? 0 : row.revoked_at ? 2 : 1),
}

function sortSessions(rows, ordering) {
  const value = HISTORY_SORT_VALUES[ordering.replace(/^-/, '')]
  if (!value) return rows
  const direction = ordering.startsWith('-') ? -1 : 1
  return [...rows].sort((a, b) => (value(a) > value(b) ? 1 : value(a) < value(b) ? -1 : 0) * direction)
}

function LoginHistoryPanel() {
  const [ordering, setOrdering] = useState('')
  const history = useQuery({ queryKey: sessionManagementKeys.history, queryFn: listSessionHistory })
  return (
    <Panel flush title="Lịch sử đăng nhập" description="Mỗi thiết bị/IP chỉ hiển thị một lần. Nếu thấy thiết bị lạ, hãy đổi mật khẩu ngay.">
      <QueryState
        query={history}
        empty={<EmptyState compact icon={<MonitorSmartphoneIcon />} title="Chưa có phiên đăng nhập nào." />}
      >
        {(sessions) => (
          <DataTable
            rowKey="id"
            rows={sortSessions(groupSessions(sessions), ordering)}
            ordering={ordering}
            onOrderingChange={setOrdering}
            caption="Lịch sử đăng nhập"
            columns={[
              { key: 'device', title: 'Thiết bị', sortField: 'device_label', card: 'title', render: (row) => row.device_label || 'Không xác định' },
              { key: 'ip', title: 'IP', sortField: 'ip_address', render: (row) => row.ip_address || '—' },
              { key: 'last_seen_at', title: 'Hoạt động gần nhất', sortField: 'last_seen_at', render: (row) => formatDateTime(row.last_seen_at) },
              { key: 'status', title: 'Trạng thái', sortField: 'status', render: sessionStatus },
            ]}
          />
        )}
      </QueryState>
    </Panel>
  )
}

/** Nhật ký thao tác của mình (superuser xem được toàn hệ thống) và lịch sử đăng nhập theo thiết bị. */
export default function AdminActivityPanel() {
  const { user } = useSession()
  const canViewAll = useAdminAccess(user).isSuperuser
  const [filters, setFilters] = useState({ scopeAll: false, action: '', ordering: '', page: 1 })
  const update = (next) => setFilters((current) => ({ ...current, page: 1, ...next }))

  const scope = filters.scopeAll && canViewAll ? 'all' : 'mine'
  const params = { scope, action: filters.action, ordering: filters.ordering, page: filters.page }
  const logs = useQuery({
    queryKey: adminAccessKeys.auditLogs(params),
    queryFn: ({ signal }) => getAdminAuditLogs({ ...params, signal }),
    placeholderData: keepPreviousData,
  })

  // Người thực hiện không nằm trong danh sách field backend cho sắp xếp.
  const logColumns = [
    { key: 'created_at', title: 'Thời điểm', sortField: 'created_at', render: (row) => formatDateTime(row.created_at) },
    { key: 'action', title: 'Thao tác', sortField: 'action', card: 'title', render: (row) => <span className="font-medium">{auditActionLabel(row.action)}</span> },
    { key: 'source', title: 'Nguồn', sortField: 'source', render: (row) => <Badge>{auditSourceLabel(row.source)}</Badge> },
    ...(scope === 'all'
      ? [{ key: 'actor', title: 'Người thực hiện', render: (row) => row.actor_email || row.actor_identifier || '—' }]
      : []),
  ]
  const logTable = (rows) => (
    <DataTable
      columns={logColumns}
      rows={rows}
      rowKey="public_id"
      loading={logs.isPending}
      ordering={filters.ordering}
      onOrderingChange={(ordering) => update({ ordering })}
      caption="Nhật ký thao tác"
      className={logs.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <div className="grid gap-4">
      <Panel
        flush
        title="Nhật ký thao tác"
        actions={canViewAll && (
          <label className="flex items-center gap-2 text-sm text-fg-muted">
            <Switch size="sm" aria-label="Xem nhật ký toàn hệ thống" checked={filters.scopeAll} onChange={(scopeAll) => update({ scopeAll })} />
            Toàn hệ thống
          </label>
        )}
      >
        <Toolbar>
          <Select
            className="w-full sm:w-72"
            aria-label="Lọc theo thao tác"
            options={ACTION_OPTIONS}
            value={filters.action}
            onChange={(action) => update({ action })}
          />
        </Toolbar>
        <QueryState
          query={logs}
          skeleton={logTable([])}
          errorTitle="Không tải được nhật ký hoạt động."
          empty={<EmptyState compact icon={<HistoryIcon />} title="Chưa có thao tác nào được ghi nhận." />}
        >
          {(data) => logTable(data.results)}
        </QueryState>
        {logs.data?.count > PAGE_SIZE && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={filters.page} pageSize={PAGE_SIZE} total={logs.data.count} onChange={(page) => setFilters((current) => ({ ...current, page }))} />
          </div>
        )}
      </Panel>

      <LoginHistoryPanel />
    </div>
  )
}
