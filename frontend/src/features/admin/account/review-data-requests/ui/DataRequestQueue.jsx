import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheckIcon, CircleXIcon, ClockIcon, FileLock2Icon, ShieldCheckIcon, TriangleAlertIcon } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router'
import {
  completeAdminDataRequest,
  dataRequestKeys,
  getAdminDataRequests,
  getAdminDataRequestSummary,
  rejectAdminDataRequest,
} from '@/entities/account/data-request'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatElapsed } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { message } from '@/shared/lib/toast'
import { Alert, Button, EmptyState, Pagination, QueryState } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, StatTiles } from '@/shared/ui/layout'
import {
  activeTileKey,
  buildQueryParams,
  FILTER_KEYS,
  hasNonDefaultFilters,
  normalizeFilters,
  PAGE_SIZE,
} from '../model/data-request-filters'
import { dataRequestColumns } from './data-request-columns'
import DataRequestDecisionDialog from './DataRequestDecisionDialog'
import DataRequestDetailSheet from './DataRequestDetailSheet'
import DataRequestToolbar from './DataRequestToolbar'

// Ô "Quá hạn" là lọc thời hạn trong trạng thái chờ; các ô còn lại là trạng thái.
const TILES = [
  { key: 'pending', icon: ClockIcon, label: m.admin_privacy_status_pending, count: 'pending', set: { status: '', sla: '' } },
  { key: 'overdue', icon: TriangleAlertIcon, label: m.admin_privacy_tile_overdue, count: 'overdue', set: { status: '', sla: 'overdue' } },
  { key: 'completed', icon: CircleCheckIcon, label: m.admin_privacy_status_completed, count: 'completed', set: { status: 'completed', sla: '' } },
  { key: 'rejected', icon: CircleXIcon, label: m.admin_privacy_status_rejected, count: 'rejected', set: { status: 'rejected', sla: '' } },
  { key: 'all', icon: ShieldCheckIcon, label: m.admin_privacy_tile_all, count: 'total', set: { status: 'all', sla: '' } },
]

/** Hàng chờ yêu cầu xóa tài khoản / xuất dữ liệu; bộ lọc, sắp xếp và trang nằm trên URL. */
export default function DataRequestQueue() {
  const location = useLocation()
  const queryClient = useQueryClient()
  const list = useListParams({ keys: FILTER_KEYS })
  const filters = normalizeFilters(list.filters)
  const params = buildQueryParams(filters, list.page)
  const [selectedId, setSelectedId] = useState('')
  const [decision, setDecision] = useState({ open: false, row: null, action: 'complete' })

  const query = useQuery({
    queryKey: dataRequestKeys.adminList(params),
    queryFn: ({ signal }) => getAdminDataRequests(params, { signal }),
    placeholderData: keepPreviousData,
  })
  const summaryQuery = useQuery({
    queryKey: dataRequestKeys.adminSummary,
    queryFn: ({ signal }) => getAdminDataRequestSummary({ signal }),
  })
  const decide = useMutation({
    mutationFn: ({ action, row, note }) => (action === 'reject'
      ? rejectAdminDataRequest(row.public_id, note)
      : completeAdminDataRequest(row.public_id, note)),
    onSuccess: () => {
      message.success(m.admin_privacy_done())
      closeDecision()
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.admin_privacy_failed())),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: dataRequestKeys.adminLists })
      queryClient.invalidateQueries({ queryKey: dataRequestKeys.adminSummary })
      queryClient.invalidateQueries({ queryKey: dataRequestKeys.adminDetails })
    },
  })

  const rows = query.data?.results || []
  const summary = summaryQuery.data
  const selectedIndex = rows.findIndex((row) => row.public_id === selectedId)
  const openDecision = (row, action) => setDecision({ open: true, row, action })
  // Giữ dòng đang xử lý khi đóng để nội dung không mất giữa hiệu ứng đóng.
  function closeDecision() {
    setDecision((current) => ({ ...current, open: false }))
  }
  const filtered = hasNonDefaultFilters(filters)
  const showOverdue = summary?.overdue > 0 && filters.sla !== 'overdue'

  const table = (items) => (
    <DataTable
      columns={dataRequestColumns({ onOpen: (row) => setSelectedId(row.public_id), onDecide: openDecision, busy: decide.isPending })}
      rows={items}
      loading={query.isPending}
      ordering={filters.ordering}
      onOrderingChange={list.setOrdering}
      onRowClick={(row) => setSelectedId(row.public_id)}
      activeKey={selectedId}
      rowProps={(row) => ({ 'data-testid': `admin-privacy-row-${row.public_id}` })}
      caption={m.admin_nav_queue_privacy_requests()}
      className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <div className="grid gap-4">
      <StatTiles
        ariaLabel={m.admin_privacy_tiles_aria()}
        value={activeTileKey(filters)}
        onChange={(key) => list.set({ export_active: '', ...(TILES.find((tile) => tile.key === key)?.set ?? TILES[0].set) })}
        items={TILES.map(({ key, icon: Icon, label, count }) => ({
          key,
          value: key,
          label: label(),
          icon: <Icon aria-hidden />,
          count: summary ? formatNumber(summary[count]) : undefined,
        }))}
      />
      {showOverdue && (
        <Alert
          tone="warning"
          title={(
            <>
              {m.admin_privacy_overdue_alert_title({ count: formatNumber(summary.overdue) })}
              {summary.oldest_pending_at && (
                <span className="font-normal"> · {m.admin_privacy_waiting({ time: formatElapsed(summary.oldest_pending_at) })}</span>
              )}
            </>
          )}
          action={<Button size="sm" onClick={() => list.set({ ...TILES[1].set, export_active: '' })}>{m.admin_privacy_overdue_alert_action()}</Button>}
        />
      )}
      <Panel flush>
        <DataRequestToolbar
          list={list}
          filters={filters}
          summary={summary}
          rows={rows}
          onRefresh={() => Promise.all([query.refetch(), summaryQuery.refetch()])}
          refreshing={query.isFetching || summaryQuery.isFetching}
        />
        <QueryState
          query={query}
          skeleton={table([])}
          errorTitle={m.admin_privacy_load_failed()}
          empty={(
            <EmptyState
              icon={<FileLock2Icon />}
              title={filtered ? m.admin_privacy_empty_filtered() : m.admin_privacy_empty()}
              action={filtered && <Button onClick={list.clear}>{m.admin_privacy_clear_filters()}</Button>}
            />
          )}
        >
          {(page) => table(page.results)}
        </QueryState>
        {query.data?.count > PAGE_SIZE && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={list.page} pageSize={PAGE_SIZE} total={query.data.count} onChange={list.setPage} />
          </div>
        )}
      </Panel>

      <DataRequestDetailSheet
        publicId={selectedId}
        onClose={() => setSelectedId('')}
        onSelect={setSelectedId}
        onStep={selectedIndex >= 0 ? (delta) => setSelectedId(rows[selectedIndex + delta].public_id) : undefined}
        canStepPrev={selectedIndex > 0}
        canStepNext={selectedIndex >= 0 && selectedIndex < rows.length - 1}
        onDecide={openDecision}
        busy={decide.isPending}
        origin={{ pathname: location.pathname, search: location.search, label: m.admin_nav_queue_privacy_requests() }}
      />
      <DataRequestDecisionDialog
        key={`${decision.row?.public_id}:${decision.action}`}
        decision={decision}
        loading={decide.isPending}
        onCancel={closeDecision}
        onSubmit={(payload) => decide.mutate(payload)}
      />
    </div>
  )
}
