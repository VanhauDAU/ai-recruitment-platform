import { KanbanSquareIcon, ListIcon } from 'lucide-react'
import { EmployerJobSelect } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { Button, Combobox, SearchInput, Segmented, Select } from '@/shared/ui/core'
import { FilterChips, Toolbar } from '@/shared/ui/layout'
import { DeleteApplicationsButton } from '@/features/employer/candidate/delete-applications'
import { sortOptions } from '../model/application-workspace'
import ApplicationFilterSheet from './ApplicationFilterSheet'

/**
 * Thanh lọc trên bảng hồ sơ: tìm (gõ tới đâu lọc tới đó), tin, chiến dịch, kiểu xem; dưới là
 * bộ lọc nhanh "Cần chú ý" (chỉ ở bảng) và "Xóa bộ lọc". `compact` (điện thoại): tin, chiến dịch,
 * trạng thái và "Cần chú ý" gom vào nút "Bộ lọc" mở tấm đáy để danh sách lên ngay dưới ô tìm.
 * Bảng trên màn rộng sắp xếp bằng tiêu đề cột; điện thoại (bảng thành thẻ) và Kanban không có
 * tiêu đề cột nên có ô "Sắp xếp" riêng (gồm "Phù hợp nhất (AI)" khi bật xếp hạng).
 */
export default function ApplicationToolbar({ workspace, counts, compact = false }) {
  const { filters, summary, view } = workspace
  const closedTotal = filters.status === 'closed' && view === 'list' ? workspace.applicationCount : 0
  // Kanban đã tách "Mới"/"Đã xem" thành cột riêng, lọc "Cần chú ý" chỉ có nghĩa ở bảng.
  const attention = view === 'list' && !compact
  const clearable = workspace.hasFilters && !compact
  return (
    <>
      <Toolbar
        start={(
          <SearchInput
            value={workspace.search}
            onChange={workspace.setSearch}
            aria-label={m.employer_workspace_app_search()}
            placeholder={m.employer_workspace_app_search_placeholder()}
          />
        )}
        end={(
          <>
            {compact && <ApplicationFilterSheet workspace={workspace} counts={counts} />}
            <Segmented
              aria-label={m.employer_workspace_app_view()}
              value={view}
              onChange={workspace.setView}
              options={[
                { value: 'list', icon: <ListIcon aria-hidden />, label: m.employer_workspace_app_view_list() },
                { value: 'kanban', icon: <KanbanSquareIcon aria-hidden />, label: m.employer_workspace_app_view_kanban() },
              ]}
            />
          </>
        )}
      >
        {(compact || view === 'kanban') && (
          <Select
            aria-label={m.employer_workspace_app_sort()}
            options={sortOptions(workspace.rankingEnabled)}
            value={workspace.ordering || 'newest'}
            onChange={(value) => workspace.setOrdering(value === 'newest' ? '' : value)}
          />
        )}
        {!compact && (
          <>
            <div className="w-full sm:w-56">
              <EmployerJobSelect
                aria-label={m.employer_workspace_app_filter_job()}
                placeholder={m.employer_workspace_app_all_jobs()}
                params={filters.campaign ? { campaign: filters.campaign } : undefined}
                value={filters.job}
                onChange={(value) => workspace.setListFilters({ job: value })}
              />
            </div>
            <div className="w-full sm:w-52">
              <Combobox
                aria-label={m.employer_workspace_app_filter_campaign()}
                placeholder={m.employer_workspace_app_all_campaigns()}
                loading={workspace.campaignOptionsLoading}
                options={workspace.campaignOptions}
                value={filters.campaign}
                onChange={(value) => workspace.setListFilters({ campaign: value, job: '' })}
              />
            </div>
          </>
        )}
      </Toolbar>
      {(attention || closedTotal > 0 || clearable) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
          {attention && (
            <FilterChips
              label={m.employer_workspace_app_attention()}
              items={[{ value: 'unanswered', label: m.employer_workspace_app_filter_unanswered(), count: summary?.unanswered }]}
              value={filters.scope === 'unanswered' ? 'unanswered' : ''}
              onChange={(value) => workspace.setListFilters({ scope: value })}
            />
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {/* Ô "Đã kết thúc": xóa một lần mọi hồ sơ đã đóng khớp bộ lọc, không chỉ trang đang xem. */}
            {closedTotal > 0 && (
              <DeleteApplicationsButton
                variant="ghost"
                filters={workspace.filterParams}
                title={m.employer_workspace_app_delete_all_title()}
                label={m.employer_workspace_app_delete_all()}
                onDeleted={() => workspace.setSelectedKeys([])}
              />
            )}
            {clearable && (
              <Button size="sm" variant="ghost" onClick={workspace.clearFilters}>{m.employer_workspace_app_clear_filters()}</Button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
