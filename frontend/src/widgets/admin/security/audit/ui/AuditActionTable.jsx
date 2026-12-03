import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ScrollText } from 'lucide-react'
import { useState } from 'react'
import { adminAccessKeys, auditActionLabel, auditSourceLabel, getAdminAuditLogs } from '@/entities/account/admin-access'
import { m } from '@/shared/config/i18n'
import { Badge, Button, EmptyState, Pagination, QueryState, Sheet } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { NetworkCell } from './audit-cells'
import { formatDateTime } from '@/shared/lib/date-time'

const PAGE_SIZE = 20

function columns(showActor) {
  return [
    { key: 'created_at', title: m.admin_security_col_time(), sortField: 'created_at', minWidth: 160, render: (row) => formatDateTime(row.created_at) },
    {
      key: 'action',
      title: m.admin_security_col_action(),
      sortField: 'action',
      card: 'title',
      minWidth: 200,
      render: (row) => <span className="font-medium">{auditActionLabel(row.action)}</span>,
    },
    ...(showActor
      ? [{
          key: 'actor',
          title: m.admin_security_col_actor(),
          minWidth: 180,
          // IP và thiết bị là dòng phụ của người thực hiện để bảng vừa vùng nội dung cạnh menu mục.
          render: (row) => (
            <div className="flex min-w-0 flex-col">
              <span className="truncate">{row.actor_email || row.actor_identifier || '—'}</span>
              <NetworkCell ip={row.ip} userAgent={row.user_agent} />
            </div>
          ),
        }]
      : []),
    {
      key: 'target',
      title: m.admin_security_col_target(),
      render: (row) => <span className="sa-mono">{row.target_type}{row.target_public_id ? ` · ${row.target_public_id}` : ''}</span>,
    },
    { key: 'source', title: m.admin_security_col_source(), sortField: 'source', render: (row) => <Badge>{auditSourceLabel(row.source)}</Badge> },
    ...(!showActor ? [{ key: 'network', title: m.admin_security_col_network(), render: (row) => <NetworkCell ip={row.ip} userAgent={row.user_agent} /> }] : []),
  ]
}

/** Bảng thao tác quản trị; bấm một dòng để xem payload đầy đủ. */
export default function AuditActionTable({ list, scope }) {
  const [selected, setSelected] = useState(null)
  const params = { ...list.params, scope }
  const query = useQuery({
    queryKey: adminAccessKeys.auditLogs(params),
    queryFn: ({ signal }) => getAdminAuditLogs({ ...params, signal }),
    placeholderData: keepPreviousData,
  })
  const table = (rows) => (
    <DataTable
      columns={columns(scope === 'all')}
      rows={rows}
      loading={query.isPending}
      ordering={list.filters.ordering}
      onOrderingChange={list.setOrdering}
      onRowClick={setSelected}
      caption={m.admin_security_tab_actions()}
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
            icon={<ScrollText />}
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
      <Sheet
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? auditActionLabel(selected.action) : ''}
        description={selected ? formatDateTime(selected.created_at) : ''}
      >
        {selected && (
          <div className="sa-detail">
            <p className="sa-sub">{selected.actor_email || selected.actor_identifier} · {selected.ip || '—'}</p>
            <p className="sa-sub">{selected.user_agent}</p>
            <h3 className="font-semibold text-fg">{m.admin_security_payload()}</h3>
            <pre className="sa-payload">
              {JSON.stringify(selected.payload, null, 2)}
            </pre>
          </div>
        )}
      </Sheet>
    </>
  )
}
