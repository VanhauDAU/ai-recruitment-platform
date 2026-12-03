import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { adminAccountKeys, getAdminAccountResource } from '@/entities/account/admin-account'
import { Pagination, QueryState } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { RESOURCE_TABLES } from './resource-columns'

const PAGE_SIZE = 20

/** Một danh sách dữ liệu của tài khoản (CV, đơn, tin…), phân trang phía server; đặt trong Panel `flush`. */
export default function AccountResourceTable({ publicId, resource }) {
  const [page, setPage] = useState(1)
  const { columns, rowKey = 'public_id' } = RESOURCE_TABLES[resource]
  const query = useQuery({
    queryKey: adminAccountKeys.resource(publicId, resource, page),
    queryFn: ({ signal }) => getAdminAccountResource(publicId, resource, page, { signal }),
    placeholderData: keepPreviousData,
  })
  const table = (rows) => <DataTable columns={columns} rows={rows} rowKey={rowKey} loading={query.isPending} />

  return (
    <>
      <QueryState query={query} skeleton={table([])}>
        {(data) => table(data.results)}
      </QueryState>
      {query.data?.count > PAGE_SIZE && (
        <div className="border-t border-line px-4 py-3">
          <Pagination page={page} pageSize={PAGE_SIZE} total={query.data.count} onChange={setPage} />
        </div>
      )}
    </>
  )
}
