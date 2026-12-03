import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getPermissionMatrix, securityAlertKeys } from '@/entities/system/security-alert'
import { m } from '@/shared/config/i18n'
import { Badge, Field, QueryState, SearchInput, Switch } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Toolbar } from '@/shared/ui/layout'

const COLUMNS = [
  {
    key: 'path',
    title: m.admin_matrix_col_endpoint(),
    card: 'title',
    minWidth: 280,
    render: (row) => (
      <div>
        <code className="text-xs">{row.method} {row.path}</code>
        {row.description && <div className="text-xs text-fg-muted">{row.description}</div>}
      </div>
    ),
  },
  {
    key: 'access',
    title: m.admin_matrix_col_access(),
    render: (row) => (row.superuser_only
      ? <Badge tone="brand">{m.admin_matrix_superuser_only()}</Badge>
      : <Badge>{m.admin_matrix_all_admins()}</Badge>),
  },
]

/** Ai dùng được endpoint nào trong API quản trị — sinh từ chính code backend. */
export default function PermissionMatrixTab() {
  const [query, setQuery] = useState('')
  const [onlySuperuser, setOnlySuperuser] = useState(false)
  const matrix = useQuery({ queryKey: securityAlertKeys.permissionMatrix, queryFn: ({ signal }) => getPermissionMatrix({ signal }), staleTime: Infinity })
  const filter = (rows) => rows.filter((row) => (
    (!onlySuperuser || row.superuser_only) && row.path.toLowerCase().includes(query.trim().toLowerCase())
  ))
  return (
    <>
      <Toolbar
        start={<SearchInput value={query} onChange={setQuery} aria-label={m.admin_matrix_search()} placeholder={m.admin_matrix_search()} />}
        end={<Field inline label={m.admin_matrix_filter_superuser()}><Switch checked={onlySuperuser} onChange={setOnlySuperuser} /></Field>}
      />
      <QueryState query={matrix} errorTitle={m.admin_access_load_error()}>
        {(rows) => (
          <DataTable
            columns={COLUMNS}
            rows={filter(rows)}
            rowKey={(row) => `${row.method} ${row.path}`}
            caption={m.admin_access_tab_matrix()}
          />
        )}
      </QueryState>
    </>
  )
}
