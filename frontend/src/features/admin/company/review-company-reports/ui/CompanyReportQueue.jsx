import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FilterIcon, FlagIcon } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router'
import {
  COMPANY_REPORT_REASON_OPTIONS,
  COMPANY_REPORT_STATUS_OPTIONS,
  companyReportKeys,
  getAdminCompanyReports,
  resolveAdminCompanyReport,
  reverseAdminCompanyReport,
} from '@/entities/company/company-report'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, DescriptionList, EmptyState, Pagination, QueryState, SearchInput, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'
import { COMPANY_REPORT_EXPORT_COLUMNS, companyReportColumns } from './company-report-columns'
import CompanyReportDecisionDialog from './CompanyReportDecisionDialog'

const PAGE_SIZE = 20
const DEFAULT_ORDERING = '-created_at'
// `status` vắng trên URL là "chờ xử lý"; `all` là bỏ lọc trạng thái.
const STATUS_OPTIONS = [...COMPANY_REPORT_STATUS_OPTIONS, { value: 'all', label: 'Tất cả trạng thái' }]
const REASON_OPTIONS = [{ value: '', label: 'Tất cả lý do' }, ...COMPANY_REPORT_REASON_OPTIONS]
const SUCCESS_MESSAGES = {
  uphold: 'Đã xác nhận báo cáo vi phạm.',
  dismiss: 'Đã bác báo cáo.',
  reverse: 'Đã gỡ kết luận, báo cáo quay lại hàng chờ.',
}

function ResolutionDetails({ report }) {
  return (
    <DescriptionList
      columns={2}
      items={[
        { key: 'resolution_note', label: 'Ghi chú kết luận gần nhất', value: report.resolution_note || '—' },
        { key: 'resolved_by', label: 'Người xử lý gần nhất', value: report.resolved_by_email || '—' },
        { key: 'resolved_at', label: 'Thời điểm xử lý', value: formatDateTime(report.resolved_at) },
        { key: 'history', label: 'Số lần quyết định', value: report.resolution_history?.length || 0 },
      ]}
    />
  )
}

/** Hàng chờ báo cáo công ty; bộ lọc, thứ tự và trang đều là trạng thái URL. */
export default function CompanyReportQueue() {
  const location = useLocation()
  const queryClient = useQueryClient()
  const list = useListParams({ keys: ['status', 'reason', 'q', 'company', 'ordering'] })
  const { status, reason, company, q } = list.filters
  const ordering = list.filters.ordering || DEFAULT_ORDERING
  const params = {
    ...(status !== 'all' && { status: status || 'pending' }),
    ...(reason && { reason }),
    ...(company && { company }),
    ...(q && { q }),
    ordering,
    page: list.page,
  }
  // `id` tăng mỗi lần mở để hộp thoại dựng form mới; khi đóng giữ nguyên để chữ không đổi lúc khép.
  const [decision, setDecision] = useState({ id: 0, action: 'uphold', open: false, report: null })
  const query = useQuery({
    queryKey: companyReportKeys.adminList(params),
    queryFn: ({ signal }) => getAdminCompanyReports(params, { signal }),
    placeholderData: keepPreviousData,
  })
  const reports = query.data?.results || []
  const activeFilterCount = [status, reason, company, q].filter(Boolean).length

  const closeDecision = () => setDecision((current) => ({ ...current, open: false }))
  const decide = useMutation({
    mutationFn: ({ action, report, note, applyHold }) => (action === 'reverse'
      ? reverseAdminCompanyReport(report.public_id, note)
      : resolveAdminCompanyReport(report.public_id, {
          status: action === 'uphold' ? 'upheld' : 'dismissed',
          note,
          apply_hold: action === 'uphold' && applyHold,
        })),
    onSuccess: (_report, { action }) => {
      toast.success(SUCCESS_MESSAGES[action])
      closeDecision()
      queryClient.invalidateQueries({ queryKey: companyReportKeys.adminLists })
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Không thể cập nhật báo cáo. Danh sách sẽ được tải lại.'))
      queryClient.invalidateQueries({ queryKey: companyReportKeys.adminLists })
    },
  })

  const columns = companyReportColumns({
    origin: { pathname: location.pathname, search: location.search, label: 'Báo cáo công ty' },
    busy: decide.isPending,
    onDecide: (report, action) => setDecision((current) => ({ id: current.id + 1, action, open: true, report })),
    onFilterCompany: company ? undefined : (value) => list.set({ company: value }),
  })
  const table = (rows) => (
    <DataTable
      columns={columns}
      rows={rows}
      loading={query.isPending}
      ordering={ordering}
      // Bỏ sắp xếp thì về mặc định; đang ở mặc định thì đảo chiều để cột thời điểm vẫn sắp tăng được.
      onOrderingChange={(next) => list.setOrdering(next === DEFAULT_ORDERING ? '' : next || (ordering === DEFAULT_ORDERING ? 'created_at' : ''))}
      renderExpanded={(report) => <ResolutionDetails report={report} />}
      className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <Panel flush>
      <Toolbar
        start={<SearchInput value={list.search} onChange={list.setSearch} aria-label="Tìm báo cáo công ty" placeholder="Mã, công ty, email, nội dung" />}
        end={(
          <DataActions
            rows={reports}
            columns={COMPANY_REPORT_EXPORT_COLUMNS}
            filename={`bao-cao-cong-ty-trang-${list.page}`}
            onRefresh={() => query.refetch()}
            refreshing={query.isFetching}
          />
        )}
      >
        <Select
          aria-label="Lọc trạng thái báo cáo"
          value={status || 'pending'}
          options={STATUS_OPTIONS}
          onChange={(value) => list.set({ status: value === 'pending' ? '' : value })}
        />
        <Select aria-label="Lọc lý do báo cáo" value={reason} options={REASON_OPTIONS} onChange={(value) => list.set({ reason: value })} />
        {company && (
          <Badge onRemove={() => list.set({ company: '' })}>{`Công ty: ${reports[0]?.company.display_name || company}`}</Badge>
        )}
        {activeFilterCount > 0 && (
          <Button size="sm" variant="ghost" icon={<FilterIcon aria-hidden />} onClick={list.clear}>
            Xóa {activeFilterCount} bộ lọc
          </Button>
        )}
      </Toolbar>
      <p className="border-b border-line px-4 py-2 text-xs text-fg-muted">
        {`${formatNumber(query.data?.count ?? 0)} báo cáo phù hợp. Trang công ty chỉ bị tạm ẩn khi quản trị viên chọn lúc xác nhận vi phạm.`}
      </p>
      <QueryState
        query={query}
        skeleton={table([])}
        errorTitle={`Không thể tải danh sách báo cáo. ${getApiErrorMessage(query.error)}`}
        empty={(
          <EmptyState
            icon={<FlagIcon />}
            title={activeFilterCount ? 'Không có báo cáo phù hợp với bộ lọc.' : 'Chưa có báo cáo trong hàng đợi.'}
          />
        )}
      >
        {(data) => table(data.results)}
      </QueryState>
      {query.data?.count > PAGE_SIZE && (
        <div className="border-t border-line px-4 py-3">
          <Pagination page={list.page} pageSize={PAGE_SIZE} total={query.data.count} onChange={list.setPage} />
        </div>
      )}
      <CompanyReportDecisionDialog
        key={decision.id}
        decision={decision}
        onCancel={() => { if (!decide.isPending) closeDecision() }}
        onSubmit={(values) => decide.mutate({ ...decision, ...values })}
        pending={decide.isPending}
      />
    </Panel>
  )
}
