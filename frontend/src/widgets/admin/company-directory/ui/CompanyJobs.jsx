import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { BriefcaseIcon } from 'lucide-react'
import { useLocation } from 'react-router'
import { adminJobKeys, getAdminJobs, JOB_SCOPE_OPTIONS } from '@/entities/job/admin-job'
import { useListParams } from '@/shared/hooks/use-list-params'
import { EmptyState, Pagination, QueryState, SearchInput, Select } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'
import { companyJobColumns } from './company-job-columns'

const PAGE_SIZE = 20
const DEFAULT_ORDERING = '-created_at'

function scopeParams(scope) {
  if (!scope || scope === 'all') return {}
  if (scope === 'expired' || scope === 'held') return { scope }
  return { status: scope }
}

/** Tab "Tin tuyển dụng": mọi tin của NTD thuộc công ty; chỉ tải khi tab đang mở. */
export default function CompanyJobs({ company }) {
  const location = useLocation()
  const list = useListParams({ keys: ['company_job_scope', 'company_job_q', 'company_job_ordering'], searchKey: 'company_job_q' })
  const { company_job_scope: scope, company_job_q: q } = list.filters
  const ordering = list.filters.company_job_ordering || DEFAULT_ORDERING
  const params = {
    company: company.public_id,
    page: list.page,
    ordering,
    ...scopeParams(scope),
    ...(q && { q }),
  }
  const query = useQuery({
    queryKey: adminJobKeys.list(params),
    queryFn: ({ signal }) => getAdminJobs(params, { signal }),
    placeholderData: keepPreviousData,
  })
  const columns = companyJobColumns({ origin: { pathname: location.pathname, search: location.search, label: company.company_name } })
  const table = (rows) => (
    <DataTable
      columns={columns}
      rows={rows}
      loading={query.isPending}
      ordering={ordering}
      onOrderingChange={(next) => list.set({ company_job_ordering: next === DEFAULT_ORDERING ? '' : next || (ordering === DEFAULT_ORDERING ? 'created_at' : '') })}
      className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <Panel
      flush
      title={`Tin tuyển dụng (${query.data?.count ?? 0})`}
      description="Toàn bộ tin do các nhà tuyển dụng thuộc công ty đăng, bao gồm cả tin nháp, đang tuyển và đã kết thúc."
    >
      <Toolbar start={<SearchInput value={list.search} onChange={list.setSearch} aria-label="Tìm tin tuyển dụng của công ty" placeholder="Tên tin, NTD, email hoặc mã tin" />}>
        <Select
          aria-label="Lọc trạng thái tin tuyển dụng của công ty"
          value={scope || 'all'}
          options={JOB_SCOPE_OPTIONS}
          onChange={(value) => list.set({ company_job_scope: value === 'all' ? '' : value })}
        />
      </Toolbar>
      <QueryState
        query={query}
        skeleton={table([])}
        errorTitle="Không thể tải tin tuyển dụng của công ty"
        empty={<EmptyState icon={<BriefcaseIcon />} title="Công ty chưa có tin tuyển dụng phù hợp" compact />}
      >
        {(data) => table(data.results)}
      </QueryState>
      {query.data?.count > PAGE_SIZE && (
        <div className="border-t border-line px-4 py-3">
          <Pagination page={list.page} pageSize={PAGE_SIZE} total={query.data.count} onChange={list.setPage} />
        </div>
      )}
    </Panel>
  )
}
