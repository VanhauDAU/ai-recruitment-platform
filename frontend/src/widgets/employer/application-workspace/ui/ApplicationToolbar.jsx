import { KanbanSquareIcon, ListIcon } from 'lucide-react'
import { EmployerJobSelect } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { Button, Combobox, SearchInput, Segmented } from '@/shared/ui/core'
import { FilterChips, Toolbar } from '@/shared/ui/layout'
import { DeleteApplicationsButton } from '@/features/employer/candidate/delete-applications'

/**
 * Thanh lọc trên bảng hồ sơ: tìm (gõ tới đâu lọc tới đó), tin, chiến dịch, kiểu xem; dưới là
 * bộ lọc nhanh "Cần chú ý" (chỉ ở bảng) và "Xóa bộ lọc".
 */
export default function ApplicationToolbar({ workspace }) {
  const { filters, summary, view } = workspace
  const closedTotal = filters.status === 'closed' && view === 'list' ? workspace.applicationCount : 0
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
          <Segmented
            aria-label={m.employer_workspace_app_view()}
            value={view}
            onChange={workspace.setView}
            options={[
              { value: 'list', icon: <ListIcon aria-hidden />, label: m.employer_workspace_app_view_list() },
              { value: 'kanban', icon: <KanbanSquareIcon aria-hidden />, label: m.employer_workspace_app_view_kanban() },
            ]}
          />
        )}
      >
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
      </Toolbar>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        {/* Kanban đã tách "Mới"/"Đã xem" thành cột riêng, lọc "Cần chú ý" chỉ có nghĩa ở bảng. */}
        {view === 'list' && (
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
          {workspace.hasFilters && (
            <Button size="sm" variant="ghost" onClick={workspace.clearFilters}>{m.employer_workspace_app_clear_filters()}</Button>
          )}
        </div>
      </div>
    </>
  )
}
