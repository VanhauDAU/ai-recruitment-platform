import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CircleAlertIcon, CircleCheckIcon, CircleXIcon, ClipboardCheckIcon, ClockIcon } from 'lucide-react'
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import {
  adminEmployerVerificationKeys,
  getAdminEmployerVerifications,
  getAdminEmployerVerificationSummary,
} from '@/entities/company/admin-employer-verification'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Alert, Button, EmptyState, Pagination, QueryState } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, StatTiles } from '@/shared/ui/layout'
import { listOrdering } from '../model/list-ordering'
import {
  activeVerificationTile,
  buildVerificationApiParams,
  DEFAULT_VERIFICATION_ORDERING,
  DEFAULT_VERIFICATION_STATUS,
  hasCustomVerificationFilters,
  VERIFICATION_PAGE_SIZE,
  VERIFICATION_QUERY_KEYS,
  verificationFiltersFromQuery,
} from '../model/verification-query'
import { verificationColumns } from './verification-columns'
import VerificationQueueToolbar from './VerificationQueueToolbar'

const STATUS_TILES = [
  { value: 'actionable', label: m.admin_verify_queue_tile_actionable, icon: ClipboardCheckIcon, count: 'pending' },
  { value: 'overdue', label: m.admin_verify_queue_tile_overdue, icon: ClockIcon, count: 'overdue' },
  { value: 'changes_requested', label: m.admin_verify_queue_tile_changes, icon: CircleAlertIcon, count: 'changes_requested' },
  { value: 'approved', label: m.admin_verify_queue_tile_approved, icon: CircleCheckIcon, count: 'approved' },
  { value: 'rejected', label: m.admin_verify_queue_tile_rejected, icon: CircleXIcon, count: 'rejected' },
]

/** Hàng chờ xác thực hồ sơ nhà tuyển dụng; bộ lọc nằm trên URL với tiền tố `verify_`. */
export default function VerificationQueuePanel() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => verificationFiltersFromQuery(searchParams), [searchParams])
  const [searchDraft, setSearchDraft] = useState(null)
  const deferredSearch = useDeferredValue(filters.q.trim())
  const params = useMemo(() => buildVerificationApiParams(filters, deferredSearch), [deferredSearch, filters])

  const listQuery = useQuery({
    queryKey: adminEmployerVerificationKeys.list(params),
    queryFn: ({ signal }) => getAdminEmployerVerifications(params, { signal }),
    placeholderData: keepPreviousData,
  })
  const summaryQuery = useQuery({
    queryKey: adminEmployerVerificationKeys.summary,
    queryFn: ({ signal }) => getAdminEmployerVerificationSummary({ signal }),
  })

  const patchParams = useCallback((changes, { resetPage = true, replace = false } = {}) => {
    const next = new URLSearchParams(searchParams)
    if (resetPage) next.delete(VERIFICATION_QUERY_KEYS.page)
    Object.entries(changes).forEach(([key, value]) => {
      const queryKey = key === 'company' ? 'company' : VERIFICATION_QUERY_KEYS[key]
      if (!queryKey) return
      const isDefault = value == null
        || value === ''
        || (key === 'status' && value === DEFAULT_VERIFICATION_STATUS)
        || (key === 'ordering' && value === DEFAULT_VERIFICATION_ORDERING)
        || (key === 'page' && Number(value) <= 1)
      if (isDefault) next.delete(queryKey)
      else next.set(queryKey, String(value))
    })
    setSearchParams(next, { replace })
  }, [searchParams, setSearchParams])

  // Gõ tìm kiếm ghi URL sau 350 ms; xóa trắng thì ghi ngay.
  useEffect(() => {
    if (searchDraft === null) return undefined
    const normalized = searchDraft.trim()
    if (normalized === filters.q) return undefined
    const timeoutId = window.setTimeout(() => {
      patchParams({ q: normalized }, { replace: true })
      setSearchDraft(null)
    }, 350)
    return () => window.clearTimeout(timeoutId)
  }, [filters.q, patchParams, searchDraft])

  const chooseTile = (tile) => {
    if (tile === 'overdue') patchParams({ status: DEFAULT_VERIFICATION_STATUS, age: 'over_72h', ordering: 'submitted_at' })
    else patchParams({ status: tile || DEFAULT_VERIFICATION_STATUS, age: '', ordering: DEFAULT_VERIFICATION_ORDERING })
  }
  const clearAll = () => {
    const next = new URLSearchParams(searchParams)
    Object.values(VERIFICATION_QUERY_KEYS).forEach((key) => next.delete(key))
    next.delete('company')
    setSearchDraft(null)
    setSearchParams(next)
  }

  const summary = summaryQuery.data
  const originState = {
    origin: { pathname: location.pathname, search: location.search, label: m.admin_verify_queue_origin_label() },
  }
  const columns = verificationColumns(originState)
  const filtered = hasCustomVerificationFilters(filters)
  const table = (rows, loading = false) => (
    <DataTable
      columns={columns}
      rows={rows}
      loading={loading}
      ordering={filters.ordering}
      onOrderingChange={(next) => patchParams({ ordering: listOrdering(next, filters.ordering, DEFAULT_VERIFICATION_ORDERING) })}
      caption={m.admin_verify_queue_origin_label()}
      rowProps={(row) => ({ 'data-testid': `admin-verification-row-${row.public_id}` })}
      empty={(
        <EmptyState
          compact
          title={filtered ? m.admin_verify_queue_empty_filtered() : m.admin_verify_queue_empty()}
          action={filtered && <Button onClick={clearAll}>{m.admin_verify_queue_clear_filters()}</Button>}
        />
      )}
    />
  )

  return (
    <div className="grid gap-4" data-testid="admin-verification-queue">
      <StatTiles
        ariaLabel={m.admin_verify_queue_tiles_aria()}
        value={activeVerificationTile(filters)}
        onChange={chooseTile}
        items={STATUS_TILES.map(({ value, label, icon: Icon, count }) => ({
          key: value,
          value,
          label: label(),
          icon: <Icon aria-hidden />,
          count: summary ? formatNumber(summary[count] ?? 0) : undefined,
        }))}
      />
      {summary?.overdue > 0 && filters.age !== 'over_72h' && (
        <Alert
          tone="warning"
          title={m.admin_verify_queue_overdue_title({ count: formatNumber(summary.overdue) })}
          action={<Button size="sm" onClick={() => chooseTile('overdue')}>{m.admin_verify_queue_overdue_action()}</Button>}
        />
      )}
      <Panel flush>
        <VerificationQueueToolbar
          filters={filters}
          rows={listQuery.data?.results || []}
          searchInput={searchDraft ?? filters.q}
          refreshing={listQuery.isFetching || summaryQuery.isFetching}
          onRefresh={() => Promise.all([listQuery.refetch(), summaryQuery.refetch()])}
          onClear={clearAll}
          onPatch={patchParams}
          onSearchChange={(value) => {
            setSearchDraft(value)
            if (!value.trim() && filters.q) {
              patchParams({ q: '' }, { replace: true })
              setSearchDraft(null)
            }
          }}
        />
        <QueryState query={listQuery} isEmpty={() => false} errorTitle={m.admin_verify_queue_load_failed()} skeleton={table([], true)}>
          {(data) => (
            <div aria-busy={listQuery.isFetching} className={listQuery.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              {table(data.results || [])}
            </div>
          )}
        </QueryState>
        {listQuery.data?.count > 0 && (
          <div className="border-t border-line px-4 py-3">
            <Pagination
              page={filters.page}
              pageSize={VERIFICATION_PAGE_SIZE}
              total={listQuery.data.count}
              onChange={(page) => patchParams({ page }, { resetPage: false })}
            />
          </div>
        )}
      </Panel>
    </div>
  )
}
