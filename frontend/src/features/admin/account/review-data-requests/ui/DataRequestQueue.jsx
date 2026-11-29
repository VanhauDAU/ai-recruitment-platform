import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Empty, Skeleton } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import {
  completeAdminDataRequest,
  dataRequestKeys,
  getAdminDataRequests,
  getAdminDataRequestSummary,
  rejectAdminDataRequest,
} from '@/entities/account/data-request'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { formatElapsed } from '@/shared/lib/date-time'
import { message } from '@/shared/lib/toast'
import WorkspaceListFooter from '@/shared/ui/workspace-list/WorkspaceListFooter'
import WorkspaceSortHeader from '@/shared/ui/workspace-list/WorkspaceSortHeader'
import WorkspaceStatusTiles from '@/shared/ui/workspace-list/WorkspaceStatusTiles'
import '@/shared/ui/workspace-list/workspace-list.css'
import '@/shared/ui/workspace-list/workspace-table.css'
import {
  activeTileKey,
  buildQueryParams,
  DEFAULT_STATUS,
  defaultOrderingFor,
  FILTER_KEYS,
  hasNonDefaultFilters,
  PAGE_SIZE,
  parseQueueFilters,
} from '../model/data-request-filters'
import DataRequestDecisionDialog from './DataRequestDecisionDialog'
import DataRequestDetailDrawer from './DataRequestDetailDrawer'
import DataRequestRow from './DataRequestRow'
import DataRequestToolbar from './DataRequestToolbar'
import './data-request-queue.css'

const formatCount = (value) => Number(value ?? 0).toLocaleString(getIntlLocale())

function statusTiles(summary) {
  const count = (key) => (summary ? formatCount(summary[key]) : undefined)
  return [
    { key: 'pending', value: 'pending', label: m.admin_privacy_status_pending(), icon: <ClockCircleOutlined />, count: count('pending') },
    { key: 'overdue', value: 'overdue', label: m.admin_privacy_tile_overdue(), icon: <ExclamationCircleOutlined />, count: count('overdue') },
    { key: 'completed', value: 'completed', label: m.admin_privacy_status_completed(), icon: <CheckCircleOutlined />, count: count('completed') },
    { key: 'rejected', value: 'rejected', label: m.admin_privacy_status_rejected(), icon: <CloseCircleOutlined />, count: count('rejected') },
    { key: 'all', value: 'all', label: m.admin_privacy_tile_all(), icon: <SafetyCertificateOutlined />, count: count('total') },
  ]
}

/** Hàng chờ yêu cầu xóa tài khoản / xuất dữ liệu; bộ lọc, sắp xếp và trang nằm trên URL. */
export default function DataRequestQueue() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()

  const filters = useMemo(() => parseQueueFilters(searchParams), [searchParams])
  const queryParams = useMemo(() => buildQueryParams(filters), [filters])
  const [searchDraft, setSearchDraft] = useState(null)
  const searchInput = searchDraft ?? filters.q
  const [selectedId, setSelectedId] = useState('')
  const [decision, setDecision] = useState({ open: false, action: 'complete', row: null })

  const listQuery = useQuery({
    queryKey: dataRequestKeys.adminList(queryParams),
    queryFn: ({ signal }) => getAdminDataRequests(queryParams, { signal }),
    placeholderData: keepPreviousData,
  })
  const summaryQuery = useQuery({
    queryKey: dataRequestKeys.adminSummary,
    queryFn: ({ signal }) => getAdminDataRequestSummary({ signal }),
  })

  const rows = listQuery.data?.results || []
  const total = listQuery.data?.count || 0
  const summary = summaryQuery.data

  const patchParams = useCallback((changes, { resetPage = true, replace = false } = {}) => {
    const next = new URLSearchParams(searchParams)
    if (resetPage) next.delete('page')

    const nextStatus = 'status' in changes ? (changes.status || DEFAULT_STATUS) : filters.status
    const nextSla = 'sla' in changes ? (changes.sla || '') : filters.sla
    const nextDefaultOrdering = defaultOrderingFor({ status: nextStatus, sla: nextSla })

    Object.entries(changes).forEach(([key, value]) => {
      const isDefault = value == null
        || value === ''
        || (key === 'status' && value === DEFAULT_STATUS)
        || (key === 'page' && Number(value) <= 1)
        || (key === 'ordering' && value === nextDefaultOrdering)
      if (isDefault) next.delete(key)
      else next.set(key, String(value))
    })

    if (next.get('ordering') === nextDefaultOrdering) {
      next.delete('ordering')
    }
    setSearchParams(next, { replace })
  }, [filters.sla, filters.status, searchParams, setSearchParams])

  useEffect(() => {
    if (searchDraft === null) return undefined
    const normalized = searchDraft.trim()
    if (normalized === filters.q) return undefined
    const timeoutId = window.setTimeout(() => {
      patchParams({ q: normalized }, { replace: true })
      setSearchDraft(null)
    }, 400)
    return () => window.clearTimeout(timeoutId)
  }, [filters.q, patchParams, searchDraft])

  const decideMutation = useMutation({
    mutationFn: ({ action, row, note }) => (action === 'reject'
      ? rejectAdminDataRequest(row.public_id, note)
      : completeAdminDataRequest(row.public_id, note)),
    onSuccess: () => {
      message.success(m.admin_privacy_done())
      setDecision((current) => ({ ...current, open: false }))
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.admin_privacy_failed())),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: dataRequestKeys.adminLists })
      queryClient.invalidateQueries({ queryKey: dataRequestKeys.adminSummary })
      queryClient.invalidateQueries({ queryKey: dataRequestKeys.adminDetails })
    },
  })

  function chooseTile(tile) {
    if (tile === 'overdue') {
      patchParams({ status: 'pending', sla: 'overdue', export_active: '' })
      return
    }
    patchParams({ status: tile, sla: '', export_active: '' })
  }

  function clearFilters() {
    const next = new URLSearchParams(searchParams)
    FILTER_KEYS.forEach((key) => next.delete(key))
    setSearchDraft(null)
    setSearchParams(next)
  }

  const sortBy = (nextOrdering) => patchParams({ ordering: nextOrdering })
  const refreshAll = () => Promise.all([listQuery.refetch(), summaryQuery.refetch()])
  const openDecision = (row, action) => setDecision({ open: true, action, row })

  const selectedIndex = rows.findIndex((item) => item.public_id === selectedId)
  const stepDetail = (delta) => {
    const target = rows[selectedIndex + delta]
    if (target) setSelectedId(target.public_id)
  }

  const columns = [
    ['account_email', m.admin_privacy_col_subject(), true],
    ['kind', m.admin_privacy_col_kind_note(), true],
    ['created_at', m.admin_privacy_col_sla(), filters.status === DEFAULT_STATUS || Boolean(filters.sla)],
    ['status', m.admin_privacy_col_status(), true],
    ['handled_at', m.admin_privacy_col_handler(), false],
    [null, m.admin_privacy_col_actions(), false],
  ]

  const firstRow = (filters.page - 1) * PAGE_SIZE + 1
  const lastRow = Math.min(filters.page * PAGE_SIZE, total)
  const origin = {
    pathname: location.pathname,
    search: location.search,
    label: m.admin_nav_queue_privacy_requests(),
  }

  return (
    <div className="wt-page">
      <div className="drq-tiles">
        <WorkspaceStatusTiles
          ariaLabel={m.admin_privacy_tiles_aria()}
          items={statusTiles(summary)}
          onChange={chooseTile}
          value={activeTileKey(filters)}
        />
      </div>

      {summary?.overdue > 0 && filters.sla !== 'overdue' && (
        <Alert
          action={(
            <Button size="small" onClick={() => chooseTile('overdue')}>
              {m.admin_privacy_overdue_alert_action()}
            </Button>
          )}
          description={summary.oldest_pending_at
            ? m.admin_privacy_overdue_alert_desc({ time: formatElapsed(summary.oldest_pending_at) })
            : undefined}
          showIcon
          title={m.admin_privacy_overdue_alert_title({ count: formatCount(summary.overdue) })}
          type="warning"
        />
      )}

      <div className="wt-table wt-table--compact drq-table">
        <DataRequestToolbar
          filters={filters}
          onClear={clearFilters}
          onPatch={(changes) => patchParams(changes)}
          onRefresh={refreshAll}
          onSearchChange={(nextValue) => {
            setSearchDraft(nextValue)
            if (!nextValue.trim() && filters.q) {
              patchParams({ q: '' }, { replace: true })
              setSearchDraft(null)
            }
          }}
          refreshing={listQuery.isFetching || summaryQuery.isFetching}
          rows={rows}
          searchInput={searchInput}
          summary={summary}
        />

        <div className="wt-head">
          {columns.map(([field, label, ascendingFirst]) => (
            <span key={label}>
              {field ? (
                <WorkspaceSortHeader
                  ascendingFirst={ascendingFirst}
                  defaultOrdering={filters.defaultOrdering}
                  field={field}
                  onSort={sortBy}
                  ordering={filters.ordering}
                >
                  {label}
                </WorkspaceSortHeader>
              ) : label}
            </span>
          ))}
        </div>

        {listQuery.isError && (
          <div className="p-3">
            <Alert
              action={<Button onClick={() => listQuery.refetch()} size="small">{m.admin_privacy_retry()}</Button>}
              description={getApiErrorMessage(listQuery.error)}
              showIcon
              title={m.admin_privacy_load_failed()}
              type="error"
            />
          </div>
        )}

        {listQuery.isLoading ? (
          <div aria-label={m.admin_privacy_loading_aria()}>
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="wt-row">
                <Skeleton active className="drq-skeleton" paragraph={{ rows: 1 }} title={{ width: '45%' }} />
              </div>
            ))}
          </div>
        ) : rows.length === 0 && !listQuery.isError ? (
          <div className="wt-empty">
            <Empty
              description={hasNonDefaultFilters(filters)
                ? m.admin_privacy_empty_filtered()
                : m.admin_privacy_empty()}
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            >
              {hasNonDefaultFilters(filters) && (
                <Button onClick={clearFilters}>{m.admin_privacy_clear_filters()}</Button>
              )}
            </Empty>
          </div>
        ) : (
          <div
            aria-busy={listQuery.isFetching}
            className={`transition-opacity ${listQuery.isPlaceholderData ? 'opacity-60' : ''}`}
          >
            {rows.map((row) => (
              <DataRequestRow
                key={row.public_id}
                busy={decideMutation.isPending}
                onDecide={openDecision}
                onOpenDetail={(item) => setSelectedId(item.public_id)}
                row={row}
              />
            ))}
          </div>
        )}
      </div>

      {total > 0 && (
        <WorkspaceListFooter
          onChange={(nextPage) => patchParams({ page: nextPage > 1 ? nextPage : '' }, { resetPage: false })}
          page={filters.page}
          pageSize={PAGE_SIZE}
          summary={m.admin_privacy_range({
            first: firstRow,
            last: lastRow,
            total: formatCount(total),
          })}
          total={total}
        />
      )}

      <DataRequestDetailDrawer
        busy={decideMutation.isPending}
        canStepNext={selectedIndex >= 0 && selectedIndex < rows.length - 1}
        canStepPrev={selectedIndex > 0}
        onClose={() => setSelectedId('')}
        onDecide={openDecision}
        onSelectRequest={(nextId) => setSelectedId(nextId)}
        onStep={selectedIndex >= 0 ? stepDetail : undefined}
        open={Boolean(selectedId)}
        origin={origin}
        publicId={selectedId}
      />

      <DataRequestDecisionDialog
        decision={decision}
        loading={decideMutation.isPending}
        onCancel={() => setDecision((current) => ({ ...current, open: false }))}
        onSubmit={(payload) => decideMutation.mutate(payload)}
      />
    </div>
  )
}
