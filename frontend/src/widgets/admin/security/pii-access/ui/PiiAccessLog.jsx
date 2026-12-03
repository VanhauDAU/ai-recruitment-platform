import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Eye } from 'lucide-react'
import { useAdminAccess } from '@/entities/account/admin-access'
import { useSession } from '@/entities/account/session'
import { getPiiAccess, securityAlertKeys } from '@/entities/system/security-alert'
import { m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatDateTime } from '@/shared/lib/date-time'
import { Button, EmptyState, Input, Pagination, QueryState, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'

const PAGE_SIZE = 20
const RESOURCES = {
  account_profile: m.admin_pii_resource_account_profile,
  cv_pdf: m.admin_pii_resource_cv_pdf,
  applications_csv: m.admin_pii_resource_applications_csv,
  user_cv: m.admin_pii_resource_user_cv,
}
const RESOURCE_OPTIONS = [
  { value: '', label: m.admin_security_kind_all() },
  ...Object.entries(RESOURCES).map(([value, label]) => ({ value, label: label() })),
]

const COLUMNS = [
  { key: 'created_at', title: m.admin_security_col_time(), minWidth: 150, render: (row) => formatDateTime(row.created_at) },
  { key: 'actor', title: m.admin_pii_col_actor(), card: 'title', minWidth: 200, render: (row) => row.user_email || '—' },
  {
    key: 'resource',
    title: m.admin_pii_col_resource(),
    render: (row) => (
      <div>
        <div>{RESOURCES[row.metadata?.resource]?.() ?? row.metadata?.resource}</div>
        {row.metadata?.count !== undefined && <div className="text-xs text-fg-muted">{m.admin_pii_rows({ count: row.metadata.count })}</div>}
      </div>
    ),
  },
  { key: 'subject', title: m.admin_pii_col_subject(), render: (row) => <code className="text-xs">{row.metadata?.subject || '—'}</code> },
  { key: 'ip', title: m.admin_security_filter_ip(), render: (row) => <code className="text-xs">{row.ip || '—'}</code> },
]

// Cùng các trường bảng đang hiện; không xuất metadata thô.
const EXPORT_COLUMNS = [
  { key: 'created_at', label: m.admin_security_col_time() },
  { key: 'user_email', label: m.admin_pii_col_actor() },
  { label: m.admin_pii_col_resource(), value: (row) => RESOURCES[row.metadata?.resource]?.() ?? row.metadata?.resource },
  { label: m.admin_pii_col_rows(), value: (row) => row.metadata?.count },
  { label: m.admin_pii_col_subject(), value: (row) => row.metadata?.subject },
  { key: 'ip', label: m.admin_security_filter_ip() },
]

/** Ai đã xem/xuất dữ liệu cá nhân của ai; superuser thấy toàn hệ thống (gồm NTD tải CV). */
export default function PiiAccessLog() {
  const { user } = useSession()
  const { isSuperuser } = useAdminAccess(user)
  const list = useListParams({ keys: ['resource', 'subject'], searchKey: null })
  const params = { ...list.params, ...(isSuperuser ? { scope: 'all' } : {}) }
  const query = useQuery({
    queryKey: securityAlertKeys.piiAccess(params),
    queryFn: ({ signal }) => getPiiAccess({ ...params, signal }),
    placeholderData: keepPreviousData,
  })
  const rows = query.data?.results || []
  const table = (results) => <DataTable columns={COLUMNS} rows={results} rowKey="id" loading={query.isPending} caption={m.admin_pii_title()} />
  return (
    <Panel flush>
        <Toolbar
          start={(
            <Input
              key={list.filters.subject}
              aria-label={m.admin_pii_subject()}
              placeholder={m.admin_pii_subject()}
              defaultValue={list.filters.subject}
              onBlur={(event) => list.set({ subject: event.target.value.trim() })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') list.set({ subject: event.currentTarget.value.trim() })
              }}
            />
          )}
          end={(
            <>
              {list.hasFilters && <Button variant="ghost" onClick={list.clear}>{m.admin_security_clear_filters()}</Button>}
              <DataActions
                rows={rows}
                columns={EXPORT_COLUMNS}
                filename={`truy-cap-du-lieu-ca-nhan-trang-${list.page}`}
                exportLabel={m.admin_pii_export({ count: rows.length, page: list.page })}
                onRefresh={() => query.refetch()}
                refreshing={query.isFetching}
              />
            </>
          )}
        >
          <Select aria-label={m.admin_pii_col_resource()} value={list.filters.resource} options={RESOURCE_OPTIONS} onChange={(resource) => list.set({ resource })} />
        </Toolbar>
        <QueryState query={query} skeleton={table([])} errorTitle={m.admin_access_load_error()} empty={<EmptyState icon={<Eye />} title={m.admin_pii_empty()} />}>
          {(page) => table(page.results)}
        </QueryState>
        {query.data?.count > PAGE_SIZE && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={list.page} pageSize={PAGE_SIZE} total={query.data.count} onChange={list.setPage} />
          </div>
        )}
    </Panel>
  )
}
