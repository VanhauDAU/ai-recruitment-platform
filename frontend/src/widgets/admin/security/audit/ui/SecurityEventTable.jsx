import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ShieldAlert } from 'lucide-react'
import {
  getSecurityEvents,
  securityEventKeys,
  securityEventKindLabel,
  securityEventPortalLabel,
  securityEventReasonLabel,
  securityEventSeverityLabel,
  SEVERITY_TONES,
} from '@/entities/system/security-event'
import { m } from '@/shared/config/i18n'
import { Badge, Button, EmptyState, Pagination, QueryState } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { NetworkCell } from './audit-cells'
import { formatDateTime } from '@/shared/lib/date-time'

const PAGE_SIZE = 20

const COLUMNS = [
  { key: 'created_at', title: m.admin_security_col_time(), sortField: 'created_at', minWidth: 160, render: (row) => formatDateTime(row.created_at) },
  {
    key: 'kind',
    title: m.admin_security_col_event(),
    sortField: 'kind',
    card: 'title',
    minWidth: 200,
    render: (row) => (
      <div>
        <div className="font-medium">{securityEventKindLabel(row.kind)}</div>
        {row.metadata?.reason && <div className="sa-sub">{securityEventReasonLabel(row.metadata.reason)}</div>}
        {row.metadata?.scope && <div className="sa-mono sa-sub">{row.metadata.scope}</div>}
      </div>
    ),
  },
  {
    key: 'severity',
    title: m.admin_security_col_severity(),
    sortField: 'severity',
    render: (row) => <Badge tone={SEVERITY_TONES[row.severity]}>{securityEventSeverityLabel(row.severity)}</Badge>,
  },
  {
    key: 'account',
    title: m.admin_security_col_account(),
    minWidth: 180,
    render: (row) => (
      <div>
        <div>{row.user_email || m.admin_security_unknown_account()}</div>
        <div className="sa-sub">{securityEventPortalLabel(row.portal)}</div>
      </div>
    ),
  },
  {
    key: 'network',
    title: m.admin_security_col_network(),
    sortField: 'ip',
    render: (row) => <NetworkCell ip={row.ip} userAgent={row.user_agent} country={row.country} />,
  },
]

/** Sự kiện đăng nhập, throttle, từ chối quyền… toàn hệ thống (superuser). */
export default function SecurityEventTable({ list }) {
  const query = useQuery({
    queryKey: securityEventKeys.list(list.params),
    queryFn: ({ signal }) => getSecurityEvents({ ...list.params, signal }),
    placeholderData: keepPreviousData,
  })
  const table = (rows) => (
    <DataTable
      columns={COLUMNS}
      rows={rows}
      rowKey="id"
      loading={query.isPending}
      ordering={list.filters.ordering}
      onOrderingChange={list.setOrdering}
      caption={m.admin_security_tab_events()}
      className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <>
      <QueryState
        query={query}
        skeleton={table([])}
        errorTitle={m.admin_security_load_error()}
        empty={(
          <EmptyState
            icon={<ShieldAlert />}
            title={list.hasFilters ? m.admin_security_empty_filtered() : m.admin_security_empty()}
            action={list.hasFilters && <Button onClick={list.clear}>{m.admin_security_clear_filters()}</Button>}
          />
        )}
      >
        {(page) => table(page.results)}
      </QueryState>
      {query.data?.count > PAGE_SIZE && (
        <div className="sa-footer">
          <Pagination page={list.page} pageSize={PAGE_SIZE} total={query.data.count} onChange={list.setPage} />
        </div>
      )}
    </>
  )
}
