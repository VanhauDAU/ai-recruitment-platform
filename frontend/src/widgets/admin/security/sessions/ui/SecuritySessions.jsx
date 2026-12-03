import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { History, MonitorSmartphone } from 'lucide-react'
import { useState } from 'react'
import {
  getAdminSessions,
  getAdminSessionSummary,
  revokeAdminSessions,
  securityAlertKeys,
} from '@/entities/system/security-alert'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { Button, EmptyState, LinkButton, Pagination, QueryState, SearchInput } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, StatTiles, Toolbar } from '@/shared/ui/layout'
import PortalKillSwitch from './PortalKillSwitch'
import { authMethodLabel, PORTAL_OPTIONS } from './portal-options'

const PAGE_SIZE = 20
const HISTORY_URL = adminPath('/bao-mat/nhat-ky?tab=events&kind=login_success,login_failed')
const EXPORT_COLUMNS = [
  { key: 'user_email', label: m.admin_sessions_col_account() },
  { label: m.admin_sessions_kill_portal(), value: (row) => PORTAL_OPTIONS.find((item) => item.value === row.portal)?.label || row.portal },
  { key: 'device_label', label: m.admin_sessions_col_device() },
  { label: m.admin_sessions_col_method(), value: (row) => authMethodLabel(row.auth_method) },
  { label: m.admin_sessions_col_network(), value: (row) => [row.ip_address, row.country].filter(Boolean).join(' · ') },
  { key: 'last_seen_at', label: m.admin_sessions_col_seen() },
]

/** Phiên đang hoạt động toàn hệ thống; thu hồi từng phiên, theo IP, hàng loạt hoặc toàn cổng. */
export default function SecuritySessions() {
  const queryClient = useQueryClient()
  const list = useListParams({ keys: ['portal', 'q', 'ip', 'ordering'] })
  const [selected, setSelected] = useState([])
  const query = useQuery({
    queryKey: securityAlertKeys.sessionList(list.params),
    queryFn: ({ signal }) => getAdminSessions({ ...list.params, signal }),
    placeholderData: keepPreviousData,
  })
  const summary = useQuery({ queryKey: securityAlertKeys.sessionSummary, queryFn: ({ signal }) => getAdminSessionSummary({ signal }) })
  const revoke = useMutation({
    mutationFn: revokeAdminSessions,
    onSuccess: (result) => {
      toast.success(m.admin_sessions_revoked({ count: result.revoked }))
      setSelected([])
      queryClient.invalidateQueries({ queryKey: securityAlertKeys.sessions })
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.admin_sessions_failed())),
  })

  const columns = [
    {
      key: 'account',
      title: m.admin_sessions_col_account(),
      card: 'title',
      minWidth: 200,
      render: (row) => (
        <div>
          <div className="font-medium">{row.user_email}</div>
          <div className="text-xs text-fg-muted">{PORTAL_OPTIONS.find((item) => item.value === row.portal)?.label}</div>
        </div>
      ),
    },
    {
      key: 'device',
      title: m.admin_sessions_col_device(),
      // Cách đăng nhập là dòng phụ của thiết bị để bảng vừa vùng nội dung cạnh menu mục.
      render: (row) => (
        <div className="flex flex-col" title={row.user_agent}>
          <span>{row.device_label || '—'}</span>
          <span className="text-xs text-fg-muted">{authMethodLabel(row.auth_method)}</span>
        </div>
      ),
    },
    {
      key: 'network',
      title: m.admin_sessions_col_network(),
      sortField: 'ip_address',
      render: (row) => <code className="text-xs">{row.ip_address || '—'}{row.country ? ` · ${row.country}` : ''}</code>,
    },
    { key: 'last_seen_at', title: m.admin_sessions_col_seen(), sortField: 'last_seen_at', render: (row) => formatDateTime(row.last_seen_at) },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (row) => (
        <div className="flex flex-wrap justify-end gap-1">
          <Button size="sm" variant="ghost" danger onClick={() => revoke.mutate({ session_ids: [row.id] })}>{m.admin_sessions_revoke()}</Button>
          {row.ip_address && (
            <Button size="sm" variant="ghost" onClick={() => revoke.mutate({ ip: row.ip_address })}>{m.admin_sessions_revoke_ip()}</Button>
          )}
        </div>
      ),
    },
  ]
  const table = (rows) => (
    <DataTable
      columns={columns}
      rows={rows}
      rowKey="id"
      loading={query.isPending}
      ordering={list.filters.ordering}
      onOrderingChange={list.setOrdering}
      selectedKeys={selected}
      onSelectionChange={setSelected}
      bulkActions={(
        <Button size="sm" danger loading={revoke.isPending} onClick={() => revoke.mutate({ session_ids: selected })}>
          {m.admin_sessions_revoke_selected({ count: selected.length })}
        </Button>
      )}
      caption={m.admin_sessions_title()}
      className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )
  const sessions = query.data?.results || []
  const tileCount = (key) => {
    if (!summary.data) return undefined
    return formatNumber(key ? summary.data[key]?.count : summary.data.total)
  }

  return (
    <div className="grid gap-4">
      <StatTiles
        ariaLabel={m.admin_sessions_tiles_aria()}
        value={list.filters.portal}
        onChange={(portal) => list.set({ portal })}
        items={PORTAL_OPTIONS.map((item) => ({ key: item.value || 'all', value: item.value, label: item.label, count: tileCount(item.value) }))}
      />
      <Panel flush>
        <Toolbar
          start={<SearchInput value={list.search} onChange={list.setSearch} aria-label={m.admin_sessions_search()} placeholder={m.admin_sessions_search()} />}
          end={(
            <>
              <DataActions
                rows={sessions}
                columns={EXPORT_COLUMNS}
                filename={`phien-dang-nhap-trang-${list.page}`}
                exportLabel={m.admin_sessions_export({ count: sessions.length, page: list.page })}
                onRefresh={() => Promise.all([query.refetch(), summary.refetch()])}
                refreshing={query.isFetching || summary.isFetching}
              />
              <LinkButton size="sm" to={HISTORY_URL} icon={<History aria-hidden />}>{m.admin_sessions_history()}</LinkButton>
              <PortalKillSwitch />
            </>
          )}
        />
        <QueryState query={query} skeleton={table([])} errorTitle={m.admin_access_load_error()} empty={<EmptyState icon={<MonitorSmartphone />} title={m.admin_sessions_empty()} />}>
          {(page) => table(page.results)}
        </QueryState>
        {query.data?.count > PAGE_SIZE && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={list.page} pageSize={PAGE_SIZE} total={query.data.count} onChange={list.setPage} />
          </div>
        )}
      </Panel>
    </div>
  )
}
