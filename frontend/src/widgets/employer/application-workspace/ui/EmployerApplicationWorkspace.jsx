import { useIsFetching, useMutation, useQueryClient } from '@tanstack/react-query'
import { EyeIcon, FlagIcon, LayersIcon, MailIcon, ThumbsUpIcon, UsersIcon } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { useNavigate } from 'react-router'
import { applicationKeys, exportRecruiterApplications, RECRUITER_APPLICATION_PRINT_COLUMNS } from '@/entities/application/application'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { formatNumber } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { Badge, LoadingState, SkeletonText } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import ExportButton from '@/shared/ui/data-table/ExportButton'
import { Page, PageHeader, Panel, StatTiles } from '@/shared/ui/layout'
import { scopeBack, STATUS_TILES } from '../model/application-workspace'
import useApplicationWorkspace from '../model/use-application-workspace'
import useInterviewScheduler from '../model/use-interview-scheduler'
import ApplicationDetailDrawer from './ApplicationDetailDrawer'
import ApplicationTable from './ApplicationTable'
import ApplicationToolbar from './ApplicationToolbar'

// Kanban (kèm dnd-kit) chỉ tải khi chọn kiểu xem Kanban.
const ApplicationKanban = lazy(() => import('./ApplicationKanban'))

const TILE_ICONS = {
  all: <LayersIcon aria-hidden />,
  submitted: <MailIcon aria-hidden />,
  viewed: <EyeIcon aria-hidden />,
  shortlisted: <ThumbsUpIcon aria-hidden />,
  interviewed: <UsersIcon aria-hidden />,
  closed: <FlagIcon aria-hidden />,
}

/** Phạm vi đang xem (tin, chiến dịch, một ứng viên) dạng chip bỏ được; không có thì `null`. */
function scopeChips(workspace) {
  const { filters, scopeNames, setListFilters } = workspace
  const chips = [
    filters.job && {
      key: 'job',
      label: m.employer_workspace_app_scope_job({ name: scopeNames.job || m.employer_workspace_app_job() }),
      clear: { job: '' },
    },
    filters.campaign && {
      key: 'campaign',
      label: m.employer_workspace_app_scope_campaign({ name: scopeNames.campaign || m.employer_workspace_app_filter_campaign() }),
      clear: { campaign: '', job: '' },
    },
    filters.candidate && {
      key: 'candidate',
      label: scopeNames.candidate
        ? m.employer_workspace_app_candidate_filter({ name: scopeNames.candidate })
        : m.employer_workspace_app_candidate_filter_unknown(),
      clear: { candidate: '' },
    },
  ].filter(Boolean)
  if (!chips.length) return null
  return chips.map((chip) => (
    <Badge key={chip.key} tone="brand" size="lg" className="max-w-full" onRemove={() => setListFilters(chip.clear)}>{chip.label}</Badge>
  ))
}

// Xuất Excel do ApplicationExportButton làm ở server (cả bộ lọc, không chỉ trang đang xem); ở đây tải lại
// danh sách, số đếm, cột Kanban và in các hồ sơ của trang đang xem.
function WorkspaceDataActions({ rows }) {
  const queryClient = useQueryClient()
  const fetching = useIsFetching({ queryKey: applicationKeys.recruiterLists() }) > 0
  return (
    <DataActions
      rows={rows}
      columns={RECRUITER_APPLICATION_PRINT_COLUMNS}
      allowExport={false}
      onRefresh={() => queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterLists() })}
      refreshing={fetching}
    />
  )
}

function ApplicationExportButton({ workspace }) {
  const exportMutation = useMutation({
    mutationFn: () => exportRecruiterApplications({ ...workspace.filterParams, ordering: workspace.ordering || 'newest' }),
    onSuccess: ({ blob, filename }) => triggerBlobDownload(blob, filename),
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_workspace_app_export_failed())),
  })
  return (
    <ExportButton tone="excel" aria-label={m.employer_workspace_app_export()} loading={exportMutation.isPending} onClick={() => exportMutation.mutate()}>
      {m.employer_workspace_app_export()}
    </ExportButton>
  )
}

/** CV ứng tuyển của NTD: ô trạng thái, bảng (hoặc Kanban theo tin) và Sheet chi tiết. */
export default function EmployerApplicationWorkspace() {
  const navigate = useNavigate()
  const scheduler = useInterviewScheduler()
  const workspace = { ...useApplicationWorkspace(), scheduleInterview: scheduler.schedule }
  const { summary, filters, view } = workspace
  const counts = summary && { all: summary.total, ...summary.by_status }
  const back = scopeBack(filters)
  // Điện thoại: ô trạng thái và bộ lọc gom vào nút "Bộ lọc" để danh sách lên ngay dưới ô tìm.
  const compact = useMediaQuery('(max-width: 639.98px)')

  return (
    <Page width="wide">
      <PageHeader
        title={m.employer_workspace_title_applications()}
        help={[m.employer_page_help_applications_1(), m.employer_page_help_applications_2(), m.employer_page_help_applications_3(), m.employer_page_help_applications_4()]}
        onBack={back ? () => navigate(back.to) : undefined}
        backLabel={back?.label}
        meta={scopeChips(workspace)}
        actions={(
          <>
            <WorkspaceDataActions rows={view === 'list' ? workspace.applications : undefined} />
            <ApplicationExportButton workspace={workspace} />
          </>
        )}
      />
      {view === 'list' && !compact && (
        <StatTiles
          ariaLabel={m.employer_workspace_app_filter_status()}
          value={filters.status}
          onChange={(value) => workspace.setListFilters({ status: value, scope: '' })}
          items={STATUS_TILES.map((tile) => ({
            ...tile,
            icon: TILE_ICONS[tile.key],
            count: counts?.[tile.key] === undefined ? undefined : formatNumber(counts[tile.key]),
          }))}
        />
      )}
      <div data-testid="application-candidate-list">
        <Panel flush>
          <ApplicationToolbar workspace={workspace} counts={counts} compact={compact} />
          {view === 'kanban' ? (
            <Suspense fallback={<LoadingState delay={300} fallback={<SkeletonText lines={6} className="p-4" />} />}>
              <ApplicationKanban workspace={workspace} />
            </Suspense>
          ) : (
            <ApplicationTable workspace={workspace} />
          )}
        </Panel>
      </div>
      <ApplicationDetailDrawer workspace={workspace} />
      {scheduler.dialog}
    </Page>
  )
}
