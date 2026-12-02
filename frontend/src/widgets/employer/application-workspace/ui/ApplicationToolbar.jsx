import { AppstoreOutlined, DownloadOutlined, SearchOutlined, UnorderedListOutlined } from '@ant-design/icons'
import { useMutation } from '@tanstack/react-query'
import { Button, Input, Segmented, Select, Tooltip } from 'antd'
import { exportRecruiterApplications } from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { message } from '@/shared/lib/toast'
import WorkspaceQuickFilters from '@/shared/ui/workspace-list/WorkspaceQuickFilters'

const ORDERING_OPTIONS = [
  { value: 'newest', label: m.employer_workspace_app_sort_newest() },
  { value: 'oldest', label: m.employer_workspace_app_sort_oldest() },
  { value: 'name', label: m.employer_workspace_app_sort_name() },
]
const AI_ORDERING_OPTION = { value: 'ai_match', label: m.employer_workspace_app_sort_ai_match() }

/**
 * Thanh công cụ của bảng hồ sơ, cùng khung với danh sách tin/chiến dịch: bên trái là
 * "Cần chú ý", bên phải là Chiến dịch → Tin tuyển dụng → Sắp xếp → Tìm kiếm, rồi
 * Danh sách | Kanban và Xuất CSV.
 */
export default function ApplicationToolbar({ workspace }) {
  const { filters, summary, view } = workspace
  const exportMutation = useMutation({
    mutationFn: () => exportRecruiterApplications({ ...workspace.filterParams, ordering: workspace.ordering }),
    onSuccess: ({ blob, filename }) => triggerBlobDownload(blob, filename),
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_workspace_app_export_failed())),
  })

  return (
    <div className="wt-toolbar">
      <WorkspaceQuickFilters
        label={m.employer_workspace_app_attention()}
        ariaLabel={m.employer_workspace_app_attention()}
        items={[{ value: 'unanswered', label: m.employer_workspace_app_filter_unanswered(), tone: 'amber', hint: m.employer_workspace_app_unanswered_hint(), count: summary?.unanswered }]}
        value={filters.scope === 'unanswered' ? 'unanswered' : ''}
        onChange={(value) => workspace.setListFilters({ scope: value })}
        clearLabel={m.employer_workspace_app_clear_filters()}
        onClear={workspace.hasFilters ? workspace.clearFilters : undefined}
      />
      <div className="wt-filters aw-toolbar-filters">
        <Select
          size="large"
          aria-label={m.employer_workspace_app_filter_campaign()}
          placeholder={m.employer_workspace_app_all_campaigns()}
          allowClear
          showSearch={{ optionFilterProp: 'label' }}
          loading={workspace.campaignOptionsLoading}
          // Giữ mã thô lại cho tới khi tên chiến dịch tải xong.
          value={filters.campaign && workspace.campaignOptions.length ? filters.campaign : undefined}
          options={workspace.campaignOptions}
          onOpenChange={(open) => open && workspace.loadCampaignOptions()}
          onChange={(value) => workspace.setListFilters({ campaign: value || '', job: '' })}
        />
        <Select
          size="large"
          aria-label={m.employer_workspace_app_filter_job()}
          placeholder={m.employer_workspace_app_all_jobs()}
          allowClear
          showSearch={{ optionFilterProp: 'label' }}
          loading={workspace.jobOptionsLoading}
          value={filters.job || undefined}
          popupMatchSelectWidth={false}
          options={workspace.jobOptions}
          onChange={(value) => workspace.setListFilters({ job: value || '' })}
        />
        <Select
          size="large"
          aria-label={m.employer_workspace_app_sort()}
          value={workspace.ordering}
          popupMatchSelectWidth={false}
          options={workspace.rankingEnabled ? [AI_ORDERING_OPTION, ...ORDERING_OPTIONS] : ORDERING_OPTIONS}
          onChange={(value) => workspace.setListFilters({ ordering: value === 'newest' ? '' : value })}
        />
        <Input
          // Ô tìm kiếm tự do; đổi `q` từ ngoài (xóa bộ lọc, quay lại) thì dựng lại theo URL.
          key={filters.q}
          size="large"
          allowClear
          type="search"
          className="wt-filters__search"
          aria-label={m.employer_workspace_app_search()}
          prefix={<SearchOutlined className="text-slate-400" aria-hidden />}
          placeholder={m.employer_workspace_app_search_placeholder()}
          defaultValue={filters.q}
          onChange={(event) => {
            if (!event.target.value && filters.q) workspace.setListFilters({ q: '' })
          }}
          onPressEnter={(event) => workspace.setListFilters({ q: event.currentTarget.value.trim() })}
        />
        <div className="wt-filters__extra aw-toolbar-extra">
          <Tooltip title={workspace.filters.job ? '' : m.employer_workspace_app_kanban_pick_job()}>
            <Segmented
              aria-label={m.employer_workspace_app_view()}
              value={view}
              onChange={workspace.setView}
              options={[
                { value: 'list', icon: <UnorderedListOutlined aria-hidden />, label: m.employer_workspace_app_view_list() },
                { value: 'kanban', icon: <AppstoreOutlined aria-hidden />, label: m.employer_workspace_app_view_kanban(), disabled: !filters.job },
              ]}
            />
          </Tooltip>
          <Button icon={<DownloadOutlined />} loading={exportMutation.isPending} onClick={() => exportMutation.mutate()}>
            {m.employer_workspace_app_export()}
          </Button>
        </div>
      </div>
    </div>
  )
}
