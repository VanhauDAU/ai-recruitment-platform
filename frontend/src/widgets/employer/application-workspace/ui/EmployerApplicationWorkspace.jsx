import {
  CheckCircleOutlined,
  EyeOutlined,
  FlagOutlined,
  LikeOutlined,
  MailOutlined,
  ProfileOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { lazy, Suspense } from 'react'
import { getIntlLocale, m } from '@/shared/config/i18n'
import WorkspaceStatusTiles from '@/shared/ui/workspace-list/WorkspaceStatusTiles'
import { STATUS_TILES } from '../model/application-workspace'
import useApplicationWorkspace from '../model/use-application-workspace'
import useInterviewScheduler from '../model/use-interview-scheduler'
import ApplicationDetailDrawer from './ApplicationDetailDrawer'
import ApplicationTable from './ApplicationTable'
import ApplicationToolbar from './ApplicationToolbar'
import '@/shared/ui/workspace-list/workspace-list.css'
import '@/shared/ui/workspace-list/workspace-table.css'
import './application-workspace.css'


// Kanban (kèm dnd-kit) chỉ tải khi chọn kiểu xem Kanban.
const ApplicationKanban = lazy(() => import('./ApplicationKanban'))

const TILE_ICONS = {
  all: <ProfileOutlined />,
  submitted: <MailOutlined />,
  viewed: <EyeOutlined />,
  shortlisted: <LikeOutlined />,
  interviewed: <TeamOutlined />,
  closed: <FlagOutlined />,
}

/** Hồ sơ ứng tuyển của NTD: ô trạng thái, bảng (hoặc Kanban theo tin) và drawer chi tiết. */
export default function EmployerApplicationWorkspace() {
  const scheduler = useInterviewScheduler()
  const workspace = { ...useApplicationWorkspace(), scheduleInterview: scheduler.schedule }
  const { summary, filters, view } = workspace
  const counts = summary && { all: summary.total, ...summary.by_status }
  const toolbar = <ApplicationToolbar workspace={workspace} />
  const candidateName = filters.candidate && workspace.applications[0]?.candidate_name

  return (
    <section className="wt-page aw-page">
      {view === 'list' && (
        <WorkspaceStatusTiles
          ariaLabel={m.employer_workspace_app_filter_status()}
          value={filters.status}
          onChange={(value) => workspace.setListFilters({ status: value, scope: '' })}
          items={STATUS_TILES.map((tile) => ({
            ...tile,
            icon: TILE_ICONS[tile.key],
            count: counts?.[tile.key] === undefined ? undefined : counts[tile.key].toLocaleString(getIntlLocale()),
          }))}
        />
      )}
      {filters.candidate && (
        <div className="aw-candidate-filter" role="status">
          <CheckCircleOutlined aria-hidden />
          <span>{candidateName ? m.employer_workspace_app_candidate_filter({ name: candidateName }) : m.employer_workspace_app_candidate_filter_unknown()}</span>
          <button type="button" className="ws-link-button" onClick={() => workspace.setListFilters({ candidate: '' })}>
            {m.employer_workspace_app_candidate_filter_clear()}
          </button>
        </div>
      )}
      {view === 'kanban' ? (
        <>
          <div className="wt-table">{toolbar}</div>
          <Suspense fallback={null}><ApplicationKanban workspace={workspace} /></Suspense>
        </>
      ) : (
        <ApplicationTable workspace={workspace} toolbar={toolbar} />
      )}
      <ApplicationDetailDrawer workspace={workspace} />
      {scheduler.dialog}
    </section>
  )
}
