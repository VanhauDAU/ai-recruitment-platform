import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Building2Icon, FileClockIcon, PencilIcon, UsersIcon } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import {
  adminCompanyKeys,
  getAdminCompanies,
  getAdminCompanySummary,
  RECRUITER_VERIFICATION,
} from '@/entities/company/admin-company'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatNumber } from '@/shared/lib/format'
import { Button, EmptyState, Pagination, QueryState, SearchInput, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { FilterChips, Panel, StatTiles, Toolbar } from '@/shared/ui/layout'
import { companyColumns } from './company-columns'

const PAGE_SIZE = 20
const DEFAULT_ORDERING = '-updated_at'

const VERIFICATION_OPTIONS = [
  { value: '', label: m.admin_company_list_verification_all() },
  ...Object.entries(RECRUITER_VERIFICATION).map(([value, { label }]) => ({ value, label })),
]
// Ô tóm tắt đầu tiên và chip cùng lọc theo `has_owner`; hai ô còn lại mở tab hàng chờ.
const OWNER_CHIPS = [
  { value: 'false', label: m.admin_company_list_chip_no_owner() },
  { value: 'ineligible', label: m.admin_company_list_chip_ineligible() },
]
const TAB_TILES = new Set(['updates', 'content-changes'])
const EXPORT_COLUMNS = [
  { key: 'code', label: m.admin_company_list_csv_code() },
  { key: 'company_name', label: m.admin_company_list_col_company() },
  { key: 'tax_code', label: m.admin_company_list_csv_tax_code() },
  { label: m.admin_company_list_csv_owner(), value: (row) => row.owners?.[0]?.full_name || row.owners?.[0]?.email || '' },
  { key: 'recruiter_count', label: m.admin_company_list_col_recruiters() },
  { key: 'pending_update_count', label: m.admin_company_list_col_updates() },
  { key: 'updated_at', label: m.admin_company_list_col_updated() },
]

export default function AdminCompanyDirectory({ onOpenTab }) {
  const navigate = useNavigate()
  const location = useLocation()
  const list = useListParams({ keys: ['q', 'has_owner', 'recruiter_verification_status', 'ordering'] })
  const ordering = list.filters.ordering || DEFAULT_ORDERING
  const params = { ...list.params, ordering }
  const query = useQuery({
    queryKey: adminCompanyKeys.list(params),
    queryFn: ({ signal }) => getAdminCompanies(params, { signal }),
    placeholderData: keepPreviousData,
  })
  const summary = useQuery({
    queryKey: adminCompanyKeys.summary,
    queryFn: ({ signal }) => getAdminCompanySummary({ signal }),
  })
  const rows = query.data?.results || []
  const tileCount = (key) => (summary.data ? formatNumber(summary.data[key] ?? 0) : undefined)

  const openCompany = (company) => navigate(adminPath(`/cong-ty/${company.public_id}`), {
    state: { origin: { pathname: location.pathname, search: location.search, label: m.admin_company_list_origin_label() } },
  })
  const columns = companyColumns({
    onOpen: openCompany,
    onOpenUpdates: (company) => navigate(adminPath(`/cong-ty?tab=updates&company=${encodeURIComponent(company.public_id)}`)),
  })
  const table = (data) => (
    <DataTable
      columns={columns}
      rows={data}
      loading={query.isPending}
      onRowClick={openCompany}
      ordering={ordering}
      // Bỏ sắp xếp thì về mặc định; đang ở mặc định thì đảo chiều để cột thời điểm vẫn sắp tăng được.
      onOrderingChange={(next) => list.setOrdering(next === DEFAULT_ORDERING ? '' : next || (ordering === DEFAULT_ORDERING ? 'updated_at' : ''))}
      caption={m.admin_company_list_tab_directory()}
      className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <div className="grid gap-4">
      <StatTiles
        ariaLabel={m.admin_company_list_tiles_aria()}
        value={list.filters.has_owner}
        onChange={(value) => (TAB_TILES.has(value) ? onOpenTab?.(value) : list.set({ has_owner: value }))}
        items={[
          { key: 'all', value: '', label: m.admin_company_list_tile_all(), icon: <Building2Icon aria-hidden />, count: tileCount('total') },
          { key: 'owner', value: 'not_single', label: m.admin_company_list_tile_owner_review(), icon: <UsersIcon aria-hidden />, count: tileCount('companies_without_single_owner') },
          { key: 'updates', value: 'updates', label: m.admin_company_list_tile_updates(), icon: <FileClockIcon aria-hidden />, count: tileCount('pending_update_requests') },
          { key: 'content', value: 'content-changes', label: m.admin_company_list_tile_content(), icon: <PencilIcon aria-hidden />, count: tileCount('unreviewed_content_changes') },
        ]}
      />
      <Panel flush>
        <Toolbar
          start={(
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              aria-label={m.admin_company_list_search_aria()}
              placeholder={m.admin_company_list_search_placeholder()}
            />
          )}
          end={(
            <DataActions
              rows={rows}
              columns={EXPORT_COLUMNS}
              filename={`cong-ty-trang-${list.page}`}
              exportLabel={m.admin_company_list_export_scope({ count: rows.length, page: list.page })}
              onRefresh={() => Promise.all([query.refetch(), summary.refetch()])}
              refreshing={query.isFetching || summary.isFetching}
            />
          )}
        >
          <Select
            aria-label={m.admin_company_list_verification_aria()}
            value={list.filters.recruiter_verification_status}
            options={VERIFICATION_OPTIONS}
            onChange={(value) => list.set({ recruiter_verification_status: value })}
          />
          <FilterChips
            label={m.admin_company_list_quick_label()}
            ariaLabel={m.admin_company_list_quick_aria()}
            items={OWNER_CHIPS}
            value={list.filters.has_owner}
            onChange={(value) => list.set({ has_owner: value })}
          />
          {list.hasFilters && <Button size="sm" variant="ghost" onClick={list.clear}>{m.admin_company_list_clear_filters()}</Button>}
        </Toolbar>
        <QueryState
          query={query}
          skeleton={table([])}
          errorTitle={m.admin_company_list_load_error()}
          empty={<EmptyState icon={<Building2Icon />} title={m.admin_company_list_empty()} />}
        >
          {(page) => table(page.results)}
        </QueryState>
        {summary.isError && <p className="border-t border-line px-4 py-2 text-xs text-fg-muted">{m.admin_company_list_summary_error()}</p>}
        {query.data?.count > PAGE_SIZE && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={list.page} pageSize={PAGE_SIZE} total={query.data.count} onChange={list.setPage} />
          </div>
        )}
      </Panel>
    </div>
  )
}
