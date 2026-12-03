import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { FileCheckIcon } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import {
  adminEmployerVerificationKeys,
  getAdminCompanyUpdateRequests,
} from '@/entities/company/admin-employer-verification'
import { adminPath } from '@/shared/config/portals'
import { useListParams } from '@/shared/hooks/use-list-params'
import { Alert, Badge, EmptyState, Pagination, QueryState, SearchInput, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'
import { COMPANY_UPDATE_EXPORT_COLUMNS, companyUpdateColumns, UPDATE_STATUS_OPTIONS } from './company-update-columns'

const PAGE_SIZE = 20
const DEFAULT_ORDERING = '-updated_at'

export default function AdminCompanyUpdateQueue() {
  const navigate = useNavigate()
  const location = useLocation()
  // Tiền tố `update_` giữ tách bộ lọc của tab này với danh bạ công ty trên cùng URL.
  const list = useListParams({ keys: ['company', 'update_q', 'update_status', 'update_ordering'], searchKey: 'update_q' })
  const { company, update_q: q } = list.filters
  const ordering = list.filters.update_ordering || DEFAULT_ORDERING
  const params = {
    page: list.page,
    status: list.filters.update_status || 'submitted',
    ordering,
    ...(company && { company }),
    ...(q && { q }),
  }
  const query = useQuery({
    queryKey: adminEmployerVerificationKeys.companyUpdates(params),
    queryFn: ({ signal }) => getAdminCompanyUpdateRequests(params, { signal }),
    placeholderData: keepPreviousData,
  })
  const columns = companyUpdateColumns({
    onOpen: (row) => navigate(
      `${adminPath(`/nha-tuyen-dung/${row.requested_by_public_id}`)}?${new URLSearchParams({ tab: 'verification', company_update: row.public_id })}`,
      { state: { origin: { pathname: location.pathname, search: location.search, label: 'Yêu cầu cập nhật công ty' } } },
    ),
  })
  const table = (rows) => (
    <DataTable
      columns={columns}
      rows={rows}
      loading={query.isPending}
      ordering={ordering}
      onOrderingChange={(next) => list.set({ update_ordering: next === DEFAULT_ORDERING ? '' : next || (ordering === DEFAULT_ORDERING ? 'updated_at' : '') })}
      className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <Panel flush>
      <Toolbar
        start={(
          <SearchInput
            value={list.search}
            onChange={list.setSearch}
            aria-label="Tìm yêu cầu cập nhật"
            placeholder="Tìm email người gửi, tên công ty hoặc mã số thuế"
          />
        )}
        end={(
          <DataActions
            rows={query.data?.results || []}
            columns={COMPANY_UPDATE_EXPORT_COLUMNS}
            filename={`yeu-cau-cap-nhat-cong-ty-trang-${list.page}`}
            onRefresh={() => query.refetch()}
            refreshing={query.isFetching}
          />
        )}
      >
        <Select
          aria-label="Lọc trạng thái yêu cầu cập nhật"
          value={params.status}
          options={UPDATE_STATUS_OPTIONS}
          onChange={(value) => list.set({ update_status: value === 'submitted' ? '' : value })}
        />
        {company && <Badge onRemove={() => list.set({ company: '' })}>{`Mã công ty: ${company}`}</Badge>}
      </Toolbar>
      <div className="px-4 pt-3">
        <Alert tone="info" icon={<FileCheckIcon />} title="Ưu tiên yêu cầu có thay đổi pháp lý · Kiểm tra mã số thuế, tên pháp nhân và tài liệu đối chiếu trước khi phê duyệt." />
      </div>
      <QueryState
        query={query}
        skeleton={table([])}
        errorTitle="Không thể tải yêu cầu cập nhật công ty"
        empty={<EmptyState icon={<FileCheckIcon />} title="Không có yêu cầu nào đang chờ" description="Các yêu cầu mới sẽ xuất hiện tại đây để quản trị viên xử lý." />}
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
