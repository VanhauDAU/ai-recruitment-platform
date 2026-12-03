import { useQuery, useQueryClient } from '@tanstack/react-query'
import { GlobeIcon } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { formatDomainClaimDate } from '@/entities/account/employer-profile'
import {
  adminCompanyDomainClaimKeys,
  getAdminCompanyDomainClaims,
  getAdminCompanyDomainClaimSummary,
} from '@/entities/company/admin-employer-verification'
import { useRealtimeOpen } from '@/shared/api/use-realtime'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { Alert, EmptyState, Pagination, QueryState, SearchInput, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, StatTiles, Toolbar } from '@/shared/ui/layout'
import { METHOD_OPTIONS, STATUS_OPTIONS, SUMMARY_TILES } from '../model/domain-review-options'
import AdminCompanyDomainDetailSheet from './AdminCompanyDomainDetailSheet'
import { DOMAIN_CLAIM_EXPORT_COLUMNS, domainClaimColumns } from './domain-claim-columns'
import DomainReviewDialog from './DomainReviewDialog'

const PAGE_SIZE = 20
const EMPTY_FILTERS = { status: '', method: '', search: '', page: 1 }

// Ô "Tất cả" hoặc ô có bộ lọc trùng trạng thái + phương thức đang chọn.
function activeTile(filters) {
  if (!filters.status && !filters.method) return 'all'
  return SUMMARY_TILES.find((tile) => tile.filter.status === filters.status && tile.filter.method === filters.method)?.key || ''
}

/** Hàng chờ xác minh tên miền công ty: tự làm mới khi không có realtime, duyệt/từ chối/thu hồi. */
export default function AdminCompanyDomainReview() {
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [review, setReview] = useState(null)
  const [selectedClaimId, setSelectedClaimId] = useState('')
  const deferredSearch = useDeferredValue(filters.search.trim())
  const params = useMemo(() => Object.fromEntries(Object.entries({
    status: filters.status,
    method: filters.method,
    search: deferredSearch,
    page: filters.page,
  }).filter(([, value]) => value !== '' && value != null && value !== 1)), [deferredSearch, filters])
  const live = useRealtimeOpen()
  const polling = { refetchInterval: live ? false : 10_000, refetchOnWindowFocus: 'always', staleTime: 0 }
  const claimsQuery = useQuery({
    queryKey: adminCompanyDomainClaimKeys.list(params),
    queryFn: ({ signal }) => getAdminCompanyDomainClaims(params, { signal }),
    ...polling,
  })
  const summaryQuery = useQuery({
    queryKey: adminCompanyDomainClaimKeys.summary,
    queryFn: ({ signal }) => getAdminCompanyDomainClaimSummary({ signal }),
    ...polling,
  })
  const summary = summaryQuery.data
  const patch = (changes) => setFilters((current) => ({ ...current, page: 1, ...changes }))
  const columns = domainClaimColumns({
    onReview: (claim, action) => setReview({ claim, action }),
    onOpenDetail: setSelectedClaimId,
  })
  const notice = [
    summary?.needs_attention > 0 && m.admin_company_domain_attention({ count: formatNumber(summary.needs_attention) }),
    summary?.oldest_manual_pending_at && m.admin_company_domain_oldest_manual({ date: formatDomainClaimDate(summary.oldest_manual_pending_at) }),
  ].filter(Boolean).join(' · ')
  const count = (value) => (summary ? formatNumber(value ?? 0) : undefined)
  const table = (rows, loading = false) => (
    <DataTable
      columns={columns}
      rows={rows}
      loading={loading}
      caption={m.admin_company_domain_caption()}
      onRowClick={(claim) => setSelectedClaimId(claim.public_id)}
      empty={<EmptyState compact icon={<GlobeIcon />} title="Không có domain phù hợp bộ lọc" />}
    />
  )

  return (
    <div className="grid gap-4">
      <StatTiles
        ariaLabel={m.admin_company_domain_tiles_aria()}
        value={activeTile(filters)}
        onChange={(key) => patch(SUMMARY_TILES.find((tile) => tile.key === key)?.filter ?? { status: '', method: '' })}
        items={[
          { key: 'all', value: 'all', label: m.admin_company_domain_tile_all(), count: count(summary?.total) },
          ...SUMMARY_TILES.map((tile) => ({ key: tile.key, value: tile.key, label: tile.label, count: count(summary?.[tile.key]) })),
        ]}
      />
      {notice && <Alert tone="warning" title={notice} />}
      <Panel flush>
        <Toolbar
          start={(
            <SearchInput
              aria-label="Tìm domain, công ty hoặc email"
              placeholder="Tìm domain, công ty hoặc email"
              value={filters.search}
              onChange={(search) => patch({ search })}
            />
          )}
          end={(
            // Bộ lọc giữ trong state cục bộ nên không có liên kết chia sẻ.
            <DataActions
              rows={claimsQuery.data?.results || []}
              columns={DOMAIN_CLAIM_EXPORT_COLUMNS}
              filename={`xac-minh-ten-mien-trang-${filters.page}`}
              onRefresh={() => Promise.all([claimsQuery.refetch(), summaryQuery.refetch()])}
              refreshing={claimsQuery.isFetching || summaryQuery.isFetching}
            />
          )}
        >
          <div className="w-full sm:w-52">
            <Select aria-label={STATUS_OPTIONS[0].label} value={filters.status} options={STATUS_OPTIONS} onChange={(status) => patch({ status })} />
          </div>
          <div className="w-full sm:w-44">
            <Select aria-label={METHOD_OPTIONS[0].label} value={filters.method} options={METHOD_OPTIONS} onChange={(method) => patch({ method })} />
          </div>
        </Toolbar>
        <QueryState query={claimsQuery} isEmpty={() => false} skeleton={table([], true)} errorTitle="Không tải được hàng đợi xác minh domain">
          {(data) => table(data.results || [])}
        </QueryState>
        {claimsQuery.data?.count > PAGE_SIZE && (
          <div className="border-t border-line px-4 py-3">
            <Pagination
              page={filters.page}
              pageSize={PAGE_SIZE}
              total={claimsQuery.data.count}
              onChange={(page) => setFilters((current) => ({ ...current, page }))}
            />
          </div>
        )}
      </Panel>
      <DomainReviewDialog
        review={review}
        onClose={() => setReview(null)}
        onDone={async () => {
          toast.success('Đã cập nhật xác minh domain.')
          setReview(null)
          await queryClient.invalidateQueries({ queryKey: adminCompanyDomainClaimKeys.all })
        }}
      />
      <AdminCompanyDomainDetailSheet publicId={selectedClaimId} onClose={() => setSelectedClaimId('')} />
    </div>
  )
}
