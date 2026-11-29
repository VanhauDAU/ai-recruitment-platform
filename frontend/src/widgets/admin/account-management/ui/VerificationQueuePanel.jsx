import {
  AuditOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Alert, Button, Empty, Skeleton } from 'antd'
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import {
  adminEmployerVerificationKeys,
  getAdminEmployerVerifications,
  getAdminEmployerVerificationSummary,
} from '@/entities/company/admin-employer-verification'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { getIntlLocale, m } from '@/shared/config/i18n'
import WorkspaceListFooter from '@/shared/ui/workspace-list/WorkspaceListFooter'
import WorkspaceSortHeader from '@/shared/ui/workspace-list/WorkspaceSortHeader'
import WorkspaceStatusTiles from '@/shared/ui/workspace-list/WorkspaceStatusTiles'
import '@/shared/ui/workspace-list/workspace-list.css'
import '@/shared/ui/workspace-list/workspace-table.css'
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
import VerificationQueueRow from './VerificationQueueRow'
import VerificationQueueToolbar from './VerificationQueueToolbar'

const formatCount = (value) => Number(value ?? 0).toLocaleString(getIntlLocale())

function buildStatusTiles(summary) {
  const count = (key) => (summary ? formatCount(summary[key]) : undefined)
  return [
    { key: 'actionable', value: 'actionable', label: m.admin_verify_queue_tile_actionable(), icon: <AuditOutlined />, count: count('pending') },
    { key: 'overdue', value: 'overdue', label: m.admin_verify_queue_tile_overdue(), icon: <ClockCircleOutlined />, count: count('overdue') },
    { key: 'changes_requested', value: 'changes_requested', label: m.admin_verify_queue_tile_changes(), icon: <ExclamationCircleOutlined />, count: count('changes_requested') },
    { key: 'approved', value: 'approved', label: m.admin_verify_queue_tile_approved(), icon: <CheckCircleOutlined />, count: count('approved') },
    { key: 'rejected', value: 'rejected', label: m.admin_verify_queue_tile_rejected(), icon: <CloseCircleOutlined />, count: count('rejected') },
  ]
}

/** Hàng chờ xác thực hồ sơ nhà tuyển dụng trên bảng workspace responsive. */
export default function VerificationQueuePanel() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => verificationFiltersFromQuery(searchParams), [searchParams])
  const [searchDraft, setSearchDraft] = useState(null)
  const searchInput = searchDraft ?? filters.q
  const deferredSearch = useDeferredValue(filters.q.trim())

  const params = useMemo(
    () => buildVerificationApiParams(filters, deferredSearch),
    [deferredSearch, filters],
  )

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
      if (key === 'submitted_range') {
        if (value?.length === 2) {
          next.set(VERIFICATION_QUERY_KEYS.submitted_from, value[0].format('YYYY-MM-DD'))
          next.set(VERIFICATION_QUERY_KEYS.submitted_to, value[1].format('YYYY-MM-DD'))
        } else {
          next.delete(VERIFICATION_QUERY_KEYS.submitted_from)
          next.delete(VERIFICATION_QUERY_KEYS.submitted_to)
        }
        return
      }
      if (key === 'company') {
        if (value) next.set('company', String(value))
        else next.delete('company')
        return
      }
      const queryKey = VERIFICATION_QUERY_KEYS[key]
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

  const chooseTile = (tileValue) => {
    if (tileValue === 'overdue') {
      patchParams({ status: DEFAULT_VERIFICATION_STATUS, age: 'over_72h', ordering: 'submitted_at' })
      return
    }
    patchParams({
      status: tileValue,
      age: '',
      ordering: DEFAULT_VERIFICATION_ORDERING,
    })
  }

  const clearAll = () => {
    const next = new URLSearchParams(searchParams)
    Object.values(VERIFICATION_QUERY_KEYS).forEach((key) => next.delete(key))
    next.delete('company')
    setSearchDraft(null)
    setSearchParams(next)
  }

  const rows = listQuery.data?.results || []
  const total = listQuery.data?.count || 0
  const summary = summaryQuery.data
  const firstRow = (filters.page - 1) * VERIFICATION_PAGE_SIZE + 1
  const lastRow = Math.min(filters.page * VERIFICATION_PAGE_SIZE, total)
  const originState = {
    origin: {
      pathname: location.pathname,
      search: location.search,
      label: m.admin_verify_queue_origin_label(),
    },
  }

  const columns = [
    ['recruiter__user__full_name', m.admin_verify_queue_col_recruiter(), true],
    ['company__company_name', m.admin_verify_queue_col_company(), true],
    ['status', m.admin_verify_queue_col_status(), true],
    ['current_document_count', m.admin_verify_queue_col_readiness(), false],
    ['submitted_at', m.admin_verify_queue_col_submitted(), false],
    [null, m.admin_verify_queue_col_actions(), false],
  ]

  return (
    <div className="wt-page" data-testid="admin-verification-queue">
      <div className="vq-tiles">
        <WorkspaceStatusTiles
          ariaLabel={m.admin_verify_queue_tiles_aria()}
          items={buildStatusTiles(summary)}
          value={activeVerificationTile(filters)}
          onChange={chooseTile}
        />
      </div>

      {summary?.overdue > 0 && filters.age !== 'over_72h' && (
        <Alert
          showIcon
          type="warning"
          title={m.admin_verify_queue_overdue_title({ count: formatCount(summary.overdue) })}
          action={(
            <Button size="small" onClick={() => chooseTile('overdue')}>
              {m.admin_verify_queue_overdue_action()}
            </Button>
          )}
        />
      )}

      <div className="wt-table wt-table--compact vq-table">
        <VerificationQueueToolbar
          filters={filters}
          rows={rows}
          searchInput={searchInput}
          refreshing={listQuery.isFetching || summaryQuery.isFetching}
          onRefresh={() => Promise.all([listQuery.refetch(), summaryQuery.refetch()])}
          onClear={clearAll}
          onPatch={(changes) => patchParams(changes)}
          onSearchChange={(nextValue) => {
            setSearchDraft(nextValue)
            if (!nextValue.trim() && filters.q) {
              patchParams({ q: '' }, { replace: true })
              setSearchDraft(null)
            }
          }}
        />

        <div className="wt-head">
          {columns.map(([field, label, ascendingFirst]) => (
            <span key={label}>
              {field ? (
                <WorkspaceSortHeader
                  field={field}
                  ascendingFirst={ascendingFirst}
                  ordering={filters.ordering}
                  defaultOrdering={DEFAULT_VERIFICATION_ORDERING}
                  onSort={(value) => patchParams({ ordering: value })}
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
              showIcon
              type="error"
              title={m.admin_verify_queue_load_failed()}
              description={getApiErrorMessage(listQuery.error)}
              action={(
                <Button size="small" onClick={() => listQuery.refetch()}>
                  {m.admin_verify_queue_retry()}
                </Button>
              )}
            />
          </div>
        )}

        {listQuery.isLoading ? (
          <div aria-label={m.admin_verify_queue_loading_aria()}>
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="wt-row">
                <Skeleton active avatar paragraph={{ rows: 1 }} title={{ width: '42%' }} className="aml-skeleton" />
              </div>
            ))}
          </div>
        ) : rows.length === 0 && !listQuery.isError ? (
          <div className="wt-empty">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={hasCustomVerificationFilters(filters)
                ? m.admin_verify_queue_empty_filtered()
                : m.admin_verify_queue_empty()}
            >
              {hasCustomVerificationFilters(filters) && (
                <Button onClick={clearAll}>{m.admin_verify_queue_clear_filters()}</Button>
              )}
            </Empty>
          </div>
        ) : (
          <div
            aria-busy={listQuery.isFetching}
            className={`transition-opacity ${listQuery.isPlaceholderData ? 'opacity-60' : ''}`}
          >
            {rows.map((row) => (
              <VerificationQueueRow key={row.public_id} row={row} originState={originState} />
            ))}
          </div>
        )}
      </div>

      {total > 0 && (
        <WorkspaceListFooter
          summary={m.admin_verify_queue_range({
            first: firstRow,
            last: lastRow,
            total: formatCount(total),
          })}
          page={filters.page}
          pageSize={VERIFICATION_PAGE_SIZE}
          total={total}
          onChange={(nextPage) => patchParams({ page: nextPage > 1 ? nextPage : '' }, { resetPage: false })}
        />
      )}
    </div>
  )
}
