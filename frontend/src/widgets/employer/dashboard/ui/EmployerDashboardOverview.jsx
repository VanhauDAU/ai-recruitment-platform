import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { PlusIcon } from 'lucide-react'
import {
  EMPLOYER_CAPABILITIES,
  EmployerReadinessGateState,
  employerReadinessAction,
  employerReadinessBlockersFor,
  useEmployerReadiness,
} from '@/entities/account/employer-profile'
import { useSession } from '@/entities/account/session'
import { employerDashboardKeys, getEmployerDashboard } from '@/entities/dashboard/employer-dashboard'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { LinkButton, QueryState, Skeleton } from '@/shared/ui/core'
import { Page, PageHeader } from '@/shared/ui/layout'
import DashboardStats from './DashboardStats'
import EmployerPromoBanners from './EmployerPromoBanners'
import FlashBadgePanel from './FlashBadgePanel'
import { RecentApplicationsPanel, RecentJobsPanel } from './RecentRecruitmentPanels'
import RecruitmentFunnelPanel from './RecruitmentFunnelPanel'
import UpcomingInterviewsPanel from './UpcomingInterviewsPanel'
import VerificationPanel from './VerificationPanel'
import './dashboard-overview.css'

const todayFormatter = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

// Cột chính: việc theo từng tin và ứng viên; cột phụ: phễu, lịch hẹn, huy hiệu.
const COLUMNS = 'grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]'

// Cùng lưới .ds-stat-tiles với số liệu thật để bố cục 2×2 cạnh banner không nhảy khi tải xong.
const statsLoading = (
  <div className="ds-stat-tiles" aria-busy="true">
    {[0, 1, 2, 3].map((index) => <Skeleton key={index} height={84} radius={12} />)}
  </div>
)

const loading = (
  <div className={COLUMNS} aria-busy="true">
    <Skeleton height={480} radius={12} />
    <Skeleton height={360} radius={12} />
  </div>
)

export default function EmployerDashboardOverview() {
  const { user } = useSession()
  const [today] = useState(() => todayFormatter.format(new Date()))
  const dashboardQuery = useQuery({ queryKey: employerDashboardKeys.all, queryFn: getEmployerDashboard })
  const {
    readiness,
    profileQuery,
    isChecking: readinessChecking,
    isAccessError: readinessError,
    canAccessCandidateData,
  } = useEmployerReadiness()

  const readinessKnown = !readinessChecking && !readinessError
  const candidateBlocker = employerReadinessBlockersFor(readiness, EMPLOYER_CAPABILITIES.CANDIDATE_DATA)[0]
  const jobBlocker = employerReadinessBlockersFor(readiness, EMPLOYER_CAPABILITIES.JOB_WORKSPACE)[0]
  const candidateActionTarget = canAccessCandidateData
    ? employerAppPath('/ho-so-ung-tuyen')
    : employerReadinessAction(candidateBlocker?.action).to
  const jobActionTarget = readinessKnown && readiness.jobWorkspaceReady
    ? employerAppPath('/tin-tuyen-dung/tao-moi')
    : employerReadinessAction(jobBlocker?.action).to
  const displayName = user?.full_name || user?.email || m.employer_workspace_employer_fallback_name()

  return (
    <Page width="wide">
      <PageHeader
        title={m.employer_workspace_dash_greeting({ name: displayName })}
        help={[m.employer_page_help_dashboard_1(), m.employer_page_help_dashboard_2(), m.employer_page_help_dashboard_3()]}
        meta={<span className="inline-block first-letter:uppercase">{today}</span>}
        actions={(
          <>
            <LinkButton to={candidateActionTarget}>{m.employer_workspace_dash_manage_applications()}</LinkButton>
            <LinkButton to={jobActionTarget} variant="primary" icon={<PlusIcon aria-hidden />}>
              {m.employer_workspace_dash_new_job()}
            </LinkButton>
          </>
        )}
      />
      {/* Banner tải riêng: lỗi dashboard vẫn hiện banner; số liệu nằm cạnh banner khi đủ rộng. */}
      <div className="dash-top">
        <div className="dash-top__grid">
          <EmployerPromoBanners />
          {dashboardQuery.isPending ? statsLoading : dashboardQuery.data && <DashboardStats summary={dashboardQuery.data.summary} />}
        </div>
      </div>
      <QueryState query={dashboardQuery} skeleton={loading} errorTitle={m.employer_workspace_dash_load_error()} isEmpty={() => false}>
        {(data) => (
          <>
            <VerificationPanel
              account={data.account}
              blocker={readinessKnown && !readiness.candidateDataAccess ? candidateBlocker : null}
              canPostJob={readinessKnown && readiness.jobWorkspaceReady}
              jobActionTarget={jobActionTarget}
            />
            <div className={COLUMNS}>
              <div className="flex min-w-0 flex-col gap-4">
                <RecentJobsPanel jobs={data.recent_jobs} jobActionTarget={jobActionTarget} />
                {canAccessCandidateData ? (
                  <RecentApplicationsPanel applications={data.recent_applications} />
                ) : (
                  <EmployerReadinessGateState
                    compact
                    capability={EMPLOYER_CAPABILITIES.CANDIDATE_DATA}
                    checking={readinessChecking}
                    error={readinessError}
                    readiness={readiness}
                    onRetry={profileQuery.refetch}
                  />
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-4">
                <RecruitmentFunnelPanel funnel={data.funnel} />
                {/* Lịch hẹn có tên ứng viên: chỉ hiện khi đã mở dữ liệu ứng viên. */}
                {canAccessCandidateData && <UpcomingInterviewsPanel />}
                <FlashBadgePanel badge={data.flash_badge} />
              </div>
            </div>
          </>
        )}
      </QueryState>
    </Page>
  )
}
