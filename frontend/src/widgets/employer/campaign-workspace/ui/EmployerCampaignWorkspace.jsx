import { useQuery } from '@tanstack/react-query'
import { Activity, FileText, HeartPulse, LayoutGrid, Share2, Users } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { EMPLOYER_CAPABILITIES, EmployerReadinessGateState, useEmployerReadiness } from '@/entities/account/employer-profile'
import { CAMPAIGN_SETUP_STATUSES, campaignKeys, getCampaign, getCampaignReport } from '@/entities/campaign/campaign'
import {
  AddCampaignJobDialog,
  CampaignLaunchChecklist,
  CampaignLaunchDialog,
  CampaignLaunchJobs,
  useCampaignLaunch,
} from '@/features/employer/campaign/launch-campaign'
import { useCampaignChannels } from '@/features/employer/campaign/manage-campaign-channels'
import { CampaignInfoForm } from '@/features/employer/campaign/manage-campaigns'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { Alert, Button, Sheet, SkeletonText, Tabs } from '@/shared/ui/core'
import { Page, PageHeader, Panel, StickyActions } from '@/shared/ui/layout'
import CampaignActivityPanel from './CampaignActivityPanel'
import CampaignApplyCvPanel from './CampaignApplyCvPanel'
import CampaignChannelsPanel from './CampaignChannelsPanel'
import CampaignHeader from './CampaignHeader'
import CampaignHealthPanel from './CampaignHealthPanel'
import CampaignJobsPanel from './CampaignJobsPanel'
import CampaignOverviewPanel from './CampaignOverviewPanel'
import '@/shared/ui/layout/tab-frame.css'
import './campaign-workspace.css'

const TABS = [
  { value: 'overview', label: () => m.employer_campaign_tab_overview(), icon: <LayoutGrid aria-hidden /> },
  { value: 'health', label: () => m.employer_campaign_tab_health(), icon: <HeartPulse aria-hidden /> },
  { value: 'apply_cv', label: () => m.employer_campaign_tab_apply_cv(), icon: <Users aria-hidden /> },
  { value: 'job', label: () => m.employer_campaign_tab_job(), icon: <FileText aria-hidden /> },
  { value: 'channels', label: () => m.employer_campaign_tab_channels(), icon: <Share2 aria-hidden /> },
  { value: 'activity', label: () => m.employer_campaign_activity_title(), icon: <Activity aria-hidden /> },
]
const LEGACY_TABS = { applications: 'apply_cv', jobs: 'job' }
const LIST_PATH = employerAppPath('/chien-dich')
const count = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0)

function CandidateDataGate({ readiness, children }) {
  if (readiness.canAccessCandidateData) return children
  return (
    <Panel>
      <EmployerReadinessGateState
        compact
        capability={EMPLOYER_CAPABILITIES.CANDIDATE_DATA}
        checking={readiness.isChecking}
        error={readiness.isAccessError}
        readiness={readiness.readiness}
        onRetry={readiness.profileQuery.refetch}
      />
    </Panel>
  )
}

/**
 * Workspace một chiến dịch: đầu trang, 6 tab (giữ `?active_tab=`), Sheet sửa thông tin. Chiến dịch
 * chưa chạy (nháp, đã lên lịch) có thêm danh sách việc còn thiếu, tab Tin là kế hoạch kích hoạt,
 * hộp thêm tin (có sẵn / tạo mới) và hộp kích hoạt.
 */
export default function EmployerCampaignWorkspace({ publicId }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [dialog, setDialog] = useState(null)
  const readiness = useEmployerReadiness()
  const campaignQuery = useQuery({ queryKey: campaignKeys.detail(publicId), queryFn: () => getCampaign(publicId), enabled: Boolean(publicId) })
  const reportQuery = useQuery({ queryKey: campaignKeys.report(publicId), queryFn: () => getCampaignReport(publicId), enabled: Boolean(publicId) })
  const inSetup = CAMPAIGN_SETUP_STATUSES.includes(campaignQuery.data?.status)
  const launchQuery = useCampaignLaunch(inSetup ? publicId : null)
  const channelsQuery = useCampaignChannels(inSetup ? publicId : null)
  const requested = searchParams.get('active_tab') || searchParams.get('tab') || 'overview'
  const activeTab = TABS.find((tab) => tab.value === (LEGACY_TABS[requested] || requested))?.value || 'overview'
  const selectTab = (value) => setSearchParams((current) => {
    const next = new URLSearchParams(current)
    next.delete('tab')
    next.set('active_tab', value)
    return next
  })

  if (campaignQuery.isPending || campaignQuery.isError) {
    return (
      <Page>
        <PageHeader back={LIST_PATH} backLabel={m.employer_campaign_setup_back_to_list()} title={m.employer_workspace_title_campaign_detail()} />
        {campaignQuery.isError ? (
          <Alert
            tone="danger"
            title={m.employer_campaign_workspace_load_error()}
            action={<Button size="sm" onClick={() => campaignQuery.refetch()}>{m.employer_campaign_retry()}</Button>}
          >
            {getApiErrorMessage(campaignQuery.error, m.employer_campaign_try_again_later())}
          </Alert>
        ) : <SkeletonText lines={12} />}
      </Page>
    )
  }

  const campaign = campaignQuery.data
  const report = reportQuery.data || {}
  const counts = {
    apply_cv: count(report.application_pair_count ?? campaign.application_pair_count ?? campaign.application_count),
    job: count(report.jobs?.total ?? campaign.job_count),
  }
  const overview = launchQuery.data
  const setupActions = {
    onEditInfo: () => setEditing(true),
    onAddJob: () => setDialog('add-job'),
    onOpenTab: selectTab,
  }
  const panels = {
    overview: <CampaignOverviewPanel campaign={campaign} report={report} reportLoading={reportQuery.isPending} />,
    health: <CampaignHealthPanel campaign={campaign} />,
    apply_cv: <CandidateDataGate readiness={readiness}><CampaignApplyCvPanel publicId={publicId} /></CandidateDataGate>,
    job: inSetup
      ? overview ? <CampaignLaunchJobs campaign={campaign} overview={overview} onAddJob={setupActions.onAddJob} /> : <Panel><SkeletonText lines={6} /></Panel>
      : <CampaignJobsPanel publicId={publicId} campaign={campaign} candidateDataAccess={readiness.canAccessCandidateData} />,
    channels: <CampaignChannelsPanel campaign={campaign} />,
    activity: <CandidateDataGate readiness={readiness}><CampaignActivityPanel publicId={publicId} /></CandidateDataGate>,
  }

  return (
    <Page width="wide">
      <CampaignHeader campaign={campaign} onEdit={() => setEditing(true)} onLaunch={() => setDialog('launch')} />
      {reportQuery.isError && <Alert tone="warning" title={m.employer_campaign_workspace_report_error()} />}
      {inSetup && (launchQuery.isError ? (
        <Alert
          tone="danger"
          title={getApiErrorMessage(launchQuery.error, m.employer_campaign_checklist_load_error())}
          action={<Button size="sm" onClick={() => launchQuery.refetch()}>{m.employer_campaign_retry()}</Button>}
        />
      ) : overview ? (
        <CampaignLaunchChecklist campaign={campaign} overview={overview} channelCount={channelsQuery.data?.length || 0} actions={setupActions} />
      ) : <Panel><SkeletonText lines={4} /></Panel>)}
      <Tabs
        ariaLabel={m.employer_campaign_workspace_tabs_aria()}
        value={activeTab}
        onChange={selectTab}
        className="ds-tab-frame campaign-tabs"
        items={TABS.map((tab) => ({
          value: tab.value,
          label: tab.label(),
          icon: tab.icon,
          count: counts[tab.value],
          content: panels[tab.value],
        }))}
      />
      {inSetup && overview && (
        <>
          <AddCampaignJobDialog campaign={campaign} overview={overview} open={dialog === 'add-job'} onClose={() => setDialog(null)} />
          <CampaignLaunchDialog key={campaign.status} campaign={campaign} overview={overview} open={dialog === 'launch'} onClose={() => setDialog(null)} />
        </>
      )}
      <Sheet open={editing} onClose={() => setEditing(false)} size="md" title={m.employer_campaign_workspace_edit_title()}>
        {editing && (
          <CampaignInfoForm
            campaign={campaign}
            onSaved={() => setEditing(false)}
            renderActions={({ pending }) => (
              <StickyActions>
                <Button disabled={pending} onClick={() => setEditing(false)}>{m.employer_campaign_cancel()}</Button>
                <Button type="submit" variant="primary" loading={pending}>{m.employer_campaign_info_submit()}</Button>
              </StickyActions>
            )}
          />
        )}
      </Sheet>
    </Page>
  )
}
