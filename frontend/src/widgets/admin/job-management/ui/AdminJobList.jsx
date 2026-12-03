import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CircleCheckIcon, FileTextIcon, FlagIcon, PauseCircleIcon, PencilLineIcon, RefreshCwIcon } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { adminJobKeys, getAdminJobs, getAdminJobSummary } from '@/entities/job/admin-job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatNumber } from '@/shared/lib/format'
import { Button, EmptyState, Pagination, QueryState, SearchInput } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { FilterChips, Panel, StatTiles, Toolbar } from '@/shared/ui/layout'
import { adminJobColumns, adminJobDetailPath } from './admin-job-columns'

const PAGE_SIZE = 20
const DEFAULT_ORDERING = '-created_at'
// `job_scope` giữ tên cũ: menu "Tin chờ duyệt lại", "Tin đang tạm giữ" và dashboard link tới.
const FILTER_KEYS = ['job_scope', 'q', 'ordering']

// Ô số liệu: phạm vi admin xem trước; `summaryKey` đọc từ GET .../summary.
const SCOPE_TILES = [
  { value: '', label: m.admin_job_list_tile_all, summaryKey: 'total', icon: <FileTextIcon aria-hidden /> },
  { value: 'active', label: m.admin_job_list_tile_active, summaryKey: 'active', icon: <CircleCheckIcon aria-hidden /> },
  { value: 'reported', label: m.admin_job_list_tile_reported, summaryKey: 'pending_reports', icon: <FlagIcon aria-hidden /> },
  { value: 'held', label: m.admin_job_list_tile_held, summaryKey: 'held', icon: <PauseCircleIcon aria-hidden /> },
  { value: 'resubmitted', label: m.admin_job_list_tile_resubmitted, summaryKey: 'resubmitted', icon: <RefreshCwIcon aria-hidden /> },
  { value: 'draft', label: m.admin_job_list_tile_draft, summaryKey: 'draft', icon: <PencilLineIcon aria-hidden /> },
]
// Chip: các phạm vi còn lại cần xem.
const SCOPE_CHIPS = [
  { value: 'expired', label: m.admin_job_list_chip_expired },
  { value: 'hidden', label: m.admin_job_list_chip_hidden },
  { value: 'closed', label: m.admin_job_list_chip_closed },
]
const EXPORT_COLUMNS = [
  { key: 'code', label: m.admin_job_list_csv_code() },
  { key: 'title', label: m.admin_job_list_col_job() },
  { key: 'company_name', label: m.admin_job_list_csv_company() },
  { label: m.admin_job_list_col_status(), value: (row) => row.status_label || row.status },
  { key: 'deadline', label: m.admin_job_list_csv_deadline() },
  { key: 'created_at', label: m.admin_job_list_csv_created() },
  { key: 'submitted_at', label: m.admin_job_list_csv_submitted() },
  { key: 'application_count', label: m.admin_job_list_csv_applications() },
  { key: 'pending_report_count', label: m.admin_job_list_csv_reports() },
]

function scopeToParams(scope) {
  if (!scope || scope === 'all') return {}
  if (scope === 'reported') return { has_reports: 'true' }
  // Trạng thái phía ứng viên tính ở server; `held` là tạm giữ của admin.
  if (['active', 'expired', 'hidden', 'held', 'resubmitted'].includes(scope)) return { scope }
  return { status: scope }
}

/** Danh sách mọi tin: lọc theo phạm vi, tìm kiếm, sắp xếp theo cột phía server. */
export default function AdminJobList() {
  const navigate = useNavigate()
  const location = useLocation()
  const list = useListParams({ keys: FILTER_KEYS })
  const { job_scope: scope, q, ordering } = list.filters
  const params = { ...scopeToParams(scope), ...(q && { q }), ordering: ordering || DEFAULT_ORDERING, page: list.page }
  const jobsQuery = useQuery({
    queryKey: adminJobKeys.list(params),
    queryFn: ({ signal }) => getAdminJobs(params, { signal }),
    // Giữ dòng trên màn khi trang, phạm vi hoặc thứ tự kế tiếp đang tải.
    placeholderData: keepPreviousData,
  })
  const summaryQuery = useQuery({
    queryKey: adminJobKeys.summary,
    queryFn: ({ signal }) => getAdminJobSummary({ signal }),
  })
  const summaryCount = (key) => (summaryQuery.data ? formatNumber(summaryQuery.data[key] ?? 0) : undefined)
  const origin = { pathname: location.pathname, search: location.search, label: m.admin_job_list_origin_label() }
  const openJob = (job) => navigate(adminJobDetailPath(job), { state: { origin } })
  const columns = adminJobColumns({ openJob, origin })
  const rows = jobsQuery.data?.results || []
  const table = (results) => (
    <DataTable
      columns={columns}
      rows={results}
      loading={jobsQuery.isPending}
      ordering={ordering}
      onOrderingChange={list.setOrdering}
      onRowClick={openJob}
      rowProps={(job) => ({ 'data-testid': `admin-job-row-${job.public_id}` })}
      caption={m.admin_job_list_col_job()}
      empty={<EmptyState compact title={m.admin_job_list_empty()} />}
      className={jobsQuery.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <div className="grid gap-3">
      <StatTiles
        ariaLabel={m.admin_job_list_tiles_aria()}
        value={scope === 'all' ? '' : scope}
        onChange={(value) => list.set({ job_scope: value })}
        items={SCOPE_TILES.map((tile) => ({
          key: tile.value || 'all',
          value: tile.value,
          label: tile.label(),
          icon: tile.icon,
          count: summaryCount(tile.summaryKey),
        }))}
      />
      {summaryQuery.isError && <p className="m-0 text-xs text-warning">{m.admin_job_list_summary_error()}</p>}
      <Panel flush>
        <Toolbar
          start={(
            <SearchInput
              aria-label={m.admin_job_list_search_aria()}
              placeholder={m.admin_job_list_search_placeholder()}
              value={list.search}
              onChange={list.setSearch}
            />
          )}
          end={(
            <>
              {list.hasFilters && <Button variant="ghost" size="sm" onClick={list.clear}>{m.admin_job_list_clear_filters()}</Button>}
              <DataActions
                rows={rows}
                columns={EXPORT_COLUMNS}
                filename={`tin-tuyen-dung-trang-${list.page}`}
                exportLabel={m.admin_job_list_export_scope({ count: rows.length, page: list.page })}
                onRefresh={() => Promise.all([jobsQuery.refetch(), summaryQuery.refetch()])}
                refreshing={jobsQuery.isFetching || summaryQuery.isFetching}
              />
            </>
          )}
        >
          <FilterChips
            label={m.admin_job_list_quick_label()}
            ariaLabel={m.admin_job_list_quick_aria()}
            value={scope}
            onChange={(value) => list.set({ job_scope: value })}
            items={SCOPE_CHIPS.map((chip) => ({ value: chip.value, label: chip.label(), count: summaryCount(chip.value) }))}
          />
        </Toolbar>
        <QueryState
          query={jobsQuery}
          errorTitle={`${m.admin_job_list_load_error()} · ${getApiErrorMessage(jobsQuery.error)}`}
          isEmpty={() => false}
          skeleton={table([])}
        >
          {(data) => table(data.results || [])}
        </QueryState>
        {jobsQuery.data?.count > 0 && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={list.page} pageSize={PAGE_SIZE} total={jobsQuery.data.count} onChange={list.setPage} />
          </div>
        )}
      </Panel>
    </div>
  )
}
