import { UsersIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { EmptyState, Pagination, QueryState } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, StatTiles } from '@/shared/ui/layout'
import { DEFAULT_ORDERING, PAGE_SIZES } from '../model/account-query'
import { listOrdering } from '../model/list-ordering'
import { RECRUITER_EXPORT_COLUMNS, recruiterColumns, USER_EXPORT_COLUMNS, userColumns } from './account-columns'
import AccountListToolbar from './AccountListToolbar'

/** Danh sách ứng viên hoặc nhà tuyển dụng: ô số liệu, thanh lọc, bảng sắp xếp phía server; bấm dòng mở chi tiết. */
export default function AccountList({
  recruiterOnly,
  list,
  tiles,
  quick,
  query,
  pageSize,
  onPageSizeChange,
  originState,
  actions,
}) {
  const columns = (recruiterOnly ? recruiterColumns : userColumns)(actions, originState)
  const ordering = list.filters.ordering || DEFAULT_ORDERING
  const table = (rows, loading = false) => (
    <DataTable
      columns={columns}
      rows={rows}
      loading={loading}
      ordering={ordering}
      onOrderingChange={(next) => list.setOrdering(listOrdering(next, ordering, DEFAULT_ORDERING))}
      caption={recruiterOnly ? m.admin_recruiter_list_tiles_aria() : m.admin_account_list_tiles_aria()}
      onRowClick={(row) => actions.onOpenDetail(row)}
      rowProps={(row) => ({ 'data-testid': `admin-account-row-${row.public_id}` })}
      empty={<EmptyState compact icon={<UsersIcon />} title={m.admin_account_list_empty()} />}
    />
  )

  return (
    <div className="grid gap-4">
      <StatTiles {...tiles} />
      <Panel flush>
        <AccountListToolbar
          list={list}
          recruiterOnly={recruiterOnly}
          {...quick}
          dataActions={(
            <DataActions
              rows={query.data?.results || []}
              columns={recruiterOnly ? RECRUITER_EXPORT_COLUMNS : USER_EXPORT_COLUMNS}
              filename={`${recruiterOnly ? 'nha-tuyen-dung' : 'ung-vien'}-trang-${list.page}`}
              onRefresh={() => query.refetch()}
              refreshing={query.isFetching}
            />
          )}
        />
        <QueryState
          query={query}
          isEmpty={() => false}
          errorTitle={recruiterOnly ? m.admin_recruiter_list_load_error() : m.admin_account_list_load_error()}
          skeleton={table([], true)}
        >
          {(data) => (
            <div aria-busy={query.isFetching} className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              {table(data.results || [])}
            </div>
          )}
        </QueryState>
        {query.data?.count > 0 && (
          <div className="border-t border-line px-4 py-3">
            <Pagination
              page={list.page}
              pageSize={pageSize}
              total={query.data.count}
              onChange={list.setPage}
              pageSizeOptions={onPageSizeChange ? PAGE_SIZES : undefined}
              onPageSizeChange={onPageSizeChange}
            />
          </div>
        )}
      </Panel>
    </div>
  )
}
