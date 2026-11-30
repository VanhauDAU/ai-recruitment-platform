import { ReloadOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Skeleton } from 'antd'
import { getEmployerDashboard } from '@/entities/dashboard/employer-dashboard'
import {
  EMPLOYER_CAPABILITIES,
  employerReadinessAction,
  employerReadinessBlockersFor,
  useEmployerReadiness,
} from '@/entities/account/employer-profile'
import { useSession } from '@/entities/account/session'
import { EmployerVerificationLifecycleAlert } from '@/features/employer/account/verify-employer-account'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import ApplicationActivityCard from './ApplicationActivityCard'
import CampaignSpotlightSection from './CampaignSpotlightSection'
import DashboardHeader from './DashboardHeader'
import DashboardSummaryCards from './DashboardSummaryCards'
import {
  DashboardComplianceNotice,
  DashboardVerificationJourney,
} from './DashboardWelcomeSections'
import RecruitmentFunnelCard from './RecruitmentFunnelCard'
import UpcomingScheduleAndTasksSection from './UpcomingScheduleAndTasksSection'
import './employer-dashboard.css'

export default function EmployerDashboardOverview() {
  const { user } = useSession()
  const dashboardQuery = useQuery({ queryKey: ['employer-dashboard'], queryFn: getEmployerDashboard })
  const {
    readiness,
    profileQuery,
    isChecking: readinessChecking,
    isAccessError: readinessError,
    canAccessCandidateData,
  } = useEmployerReadiness()

  if (dashboardQuery.isLoading) {
    return (
      <div className="min-w-0 space-y-5">
        <Skeleton active paragraph={{ rows: 2 }} />
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Skeleton active paragraph={{ rows: 6 }} />
          <Skeleton active paragraph={{ rows: 6 }} />
        </div>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
          <Skeleton active paragraph={{ rows: 8 }} />
          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      </div>
    )
  }
  if (dashboardQuery.isError) {
    return (
      <Alert
        type="error"
        showIcon
        title={m.employer_workspace_dash_load_error()}
        description={m.employer_workspace_check_connection()}
        action={<Button icon={<ReloadOutlined />} onClick={() => dashboardQuery.refetch()}>{m.employer_workspace_retry()}</Button>}
      />
    )
  }

  const data = dashboardQuery.data || {}
  const account = data.account || {}
  const verification = account.verification || {}
  const summary = data.summary || {}
  const displayName = user?.full_name || user?.email || m.employer_workspace_employer_fallback_name()
  const candidateBlocker = employerReadinessBlockersFor(
    readiness,
    EMPLOYER_CAPABILITIES.CANDIDATE_DATA,
  )[0]
  const jobBlocker = employerReadinessBlockersFor(
    readiness,
    EMPLOYER_CAPABILITIES.JOB_WORKSPACE,
  )[0]
  const candidateActionTarget = canAccessCandidateData
    ? employerAppPath('/ho-so-ung-tuyen')
    : employerReadinessAction(candidateBlocker?.action).to
  const jobWorkspaceReady = !readinessChecking && !readinessError && readiness.jobWorkspaceReady
  const jobActionTarget = jobWorkspaceReady
    ? employerAppPath('/tin-tuyen-dung/tao-moi')
    : employerReadinessAction(jobBlocker?.action).to

  return (
    <div className="min-w-0 space-y-5 pb-6 pt-3 sm:pt-5 xl:pt-6">
      <DashboardHeader
        displayName={displayName}
        account={account}
        jobActionTarget={jobActionTarget}
        candidateActionTarget={candidateActionTarget}
      />
      <EmployerVerificationLifecycleAlert
        verificationCase={{ status: account.recruiter_verification_status }}
      />
      <DashboardComplianceNotice readiness={readiness} />

      <DashboardSummaryCards summary={summary} />

      <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <ApplicationActivityCard activity={data.application_activity || []} />
        <RecruitmentFunnelCard funnel={data.funnel} />
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
        <CampaignSpotlightSection
          campaigns={data.active_campaigns || []}
          totalActive={data.active_campaigns_total || 0}
          canAccessCandidateData={canAccessCandidateData}
          jobWorkspaceReady={jobWorkspaceReady}
        />
        <UpcomingScheduleAndTasksSection
          interviews={data.upcoming_interviews || []}
          dueTasks={data.due_tasks || []}
          canAccessCandidateData={canAccessCandidateData}
          readiness={readiness}
          readinessChecking={readinessChecking}
          readinessError={readinessError}
          onRetryReadiness={profileQuery.refetch}
        />
      </div>

      <DashboardVerificationJourney
        verification={verification}
        jobWorkspaceReady={jobWorkspaceReady}
        hasPassword={Boolean(user?.has_usable_password)}
      />
    </div>
  )
}
