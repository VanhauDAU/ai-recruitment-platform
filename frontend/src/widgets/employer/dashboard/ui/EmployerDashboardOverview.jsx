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
import ApplicationTrendPanel from './ApplicationTrendPanel'
import CompanyPanel from './CompanyPanel'
import DashboardStats from './DashboardStats'
import FlashBadgePanel from './FlashBadgePanel'
import { RecentApplicationsPanel, RecentJobsPanel } from './RecentRecruitmentPanels'
import RecruitmentFunnelPanel from './RecruitmentFunnelPanel'
import VerificationPanel from './VerificationPanel'

const todayFormatter = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

const loading = (
  <div className="flex flex-col gap-4" aria-busy="true">
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {[0, 1, 2, 3].map((index) => <Skeleton key={index} height={84} radius={12} />)}
    </div>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Skeleton height={320} radius={12} />
      <Skeleton height={320} radius={12} />
    </div>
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
    <Page>
      <PageHeader
        title={m.employer_workspace_dash_greeting({ name: displayName })}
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
      <QueryState query={dashboardQuery} skeleton={loading} errorTitle={m.employer_workspace_dash_load_error()} isEmpty={() => false}>
        {(data) => (
          <>
            <VerificationPanel
              account={data.account}
              blocker={readinessKnown && !readiness.candidateDataAccess ? candidateBlocker : null}
              hasPassword={Boolean(user?.has_usable_password)}
            />
            <DashboardStats summary={data.summary} />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <ApplicationTrendPanel activity={data.application_activity} />
              <RecruitmentFunnelPanel funnel={data.funnel} />
            </div>
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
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
              <div className="grid min-w-0 items-start gap-4 md:grid-cols-2 xl:grid-cols-1">
                <FlashBadgePanel badge={data.flash_badge} />
                <CompanyPanel account={data.account} />
              </div>
            </div>
          </>
        )}
      </QueryState>
    </Page>
  )
}
