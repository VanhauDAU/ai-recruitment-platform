import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FlagIcon } from 'lucide-react'
import { useState } from 'react'
import {
  getAdminJobReports,
  jobReportKeys,
  JOB_REPORT_REASON_OPTIONS,
  JOB_REPORT_STATUS_OPTIONS,
  resolveAdminJobReport,
  reverseAdminJobReport,
} from '@/entities/job/job-report'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Button, DateRangePicker, EmptyState, Pagination, QueryState, SearchInput, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'
import { useReportParams } from '../model/use-report-params'
import { JOB_REPORT_EXPORT_COLUMNS, jobReportColumns } from './job-report-columns'
import { ReportResolution } from './JobReportCells'
import JobReportDecisionDialog from './JobReportDecisionDialog'

const PAGE_SIZE = 20
const DONE_MESSAGES = {
  uphold: 'Đã xác nhận báo cáo vi phạm.',
  dismiss: 'Đã bác báo cáo.',
  reverse: 'Đã gỡ kết luận vi phạm.',
}

/** Hàng chờ báo cáo vi phạm tin tuyển dụng: lọc, sắp xếp phía server, kết luận từng báo cáo. */
export default function JobReportQueue() {
  const list = useReportParams()
  const { filters } = list
  const [decision, setDecision] = useState(null)
  const form = useAppForm({ defaultValues: { note: '' } })
  const queryClient = useQueryClient()
  const reportsQuery = useQuery({
    queryKey: jobReportKeys.adminList(list.params),
    queryFn: ({ signal }) => getAdminJobReports(list.params, { signal }),
    placeholderData: keepPreviousData,
  })

  const decisionMutation = useMutation({
    mutationFn: ({ action, reportPublicId, note }) => (action === 'reverse'
      ? reverseAdminJobReport(reportPublicId, note)
      : resolveAdminJobReport(reportPublicId, { status: action === 'uphold' ? 'upheld' : 'dismissed', note })),
    onSuccess: (_, variables) => {
      toast.success(DONE_MESSAGES[variables.action])
      setDecision(null)
      queryClient.invalidateQueries({ queryKey: jobReportKeys.adminLists })
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Không thể cập nhật báo cáo. Danh sách sẽ được tải lại.'))
      queryClient.invalidateQueries({ queryKey: jobReportKeys.adminLists })
    },
  })

  function openDecision(report, action) {
    form.reset({ note: '' })
    setDecision({ report, action })
  }

  const columns = jobReportColumns({ onDecide: openDecision, busy: decisionMutation.isPending })
  const table = (rows) => (
    <DataTable
      columns={columns}
      rows={rows}
      loading={reportsQuery.isPending}
      ordering={filters.ordering}
      onOrderingChange={list.setOrdering}
      renderExpanded={(report) => <ReportResolution report={report} />}
      caption="Báo cáo vi phạm"
      empty={(
        <EmptyState
          compact
          icon={<FlagIcon />}
          title={list.activeFilterCount ? 'Không có báo cáo phù hợp với bộ lọc.' : 'Chưa có báo cáo trong hàng đợi.'}
        />
      )}
      className={reportsQuery.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <div className="grid gap-3">
      <p className="m-0 text-sm text-fg-muted">Chỉ kết luận vi phạm đã xác nhận mới ảnh hưởng huy hiệu người đăng.</p>
      <Panel flush>
        <Toolbar
          start={(
            <SearchInput
              aria-label="Tìm báo cáo vi phạm"
              placeholder="Mã, tin, công ty, email, nội dung"
              value={list.search}
              onChange={list.setSearch}
            />
          )}
          end={(
            <>
              {list.activeFilterCount > 0 && (
                <Button variant="ghost" size="sm" onClick={list.clear}>Xóa {list.activeFilterCount} bộ lọc</Button>
              )}
              <DataActions
                rows={reportsQuery.data?.results || []}
                columns={JOB_REPORT_EXPORT_COLUMNS}
                filename={`bao-cao-tin-tuyen-dung-trang-${list.page}`}
                onRefresh={() => reportsQuery.refetch()}
                refreshing={reportsQuery.isFetching}
              />
            </>
          )}
        >
          <Select
            aria-label="Lọc trạng thái báo cáo"
            className="w-full sm:w-48"
            value={filters.status}
            onChange={list.setStatus}
            options={[...JOB_REPORT_STATUS_OPTIONS, { value: 'all', label: 'Tất cả trạng thái' }]}
          />
          <Select
            aria-label="Lọc lý do báo cáo"
            className="w-full sm:w-56"
            value={filters.reason}
            onChange={list.setReason}
            options={[{ value: '', label: 'Tất cả lý do' }, ...JOB_REPORT_REASON_OPTIONS]}
          />
          <DateRangePicker
            aria-label="Lọc ngày báo cáo"
            className="w-full sm:w-auto"
            value={filters.createdFrom ? { from: filters.createdFrom, to: filters.createdTo } : undefined}
            onChange={list.setCreatedRange}
          />
        </Toolbar>
        <QueryState
          query={reportsQuery}
          errorTitle={`Không thể tải danh sách báo cáo · ${getApiErrorMessage(reportsQuery.error)}`}
          isEmpty={() => false}
          skeleton={table([])}
        >
          {(data) => table(data.results || [])}
        </QueryState>
        {reportsQuery.data?.count > 0 && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={list.page} pageSize={PAGE_SIZE} total={reportsQuery.data.count} onChange={list.setPage} />
          </div>
        )}
      </Panel>
      <JobReportDecisionDialog
        decision={decision}
        form={form}
        pending={decisionMutation.isPending}
        onCancel={() => setDecision(null)}
        onSubmit={(note) => decisionMutation.mutate({
          action: decision.action,
          reportPublicId: decision.report.public_id,
          note,
        })}
      />
    </div>
  )
}
