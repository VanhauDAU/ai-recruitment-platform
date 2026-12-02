import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router'
import { CAMPAIGN_SETUP_STATUSES, CampaignStatusBadge, campaignKeys, getCampaign } from '@/entities/campaign/campaign'
import {
  CampaignJobSelection,
  CampaignLaunchReview,
  SETUP_STEPS,
  setupStepStates,
  useCampaignLaunch,
} from '@/features/employer/campaign/launch-campaign'
import { CampaignChannelPicker, useCampaignChannels } from '@/features/employer/campaign/manage-campaign-channels'
import { CampaignInfoForm } from '@/features/employer/campaign/manage-campaigns'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { Alert, Button, LinkButton, SkeletonText } from '@/shared/ui/core'
import { Page, PageHeader, Panel } from '@/shared/ui/layout'
import SetupSteps from './SetupSteps'
import WizardFooter from './WizardFooter'

const STEP_INTRO = {
  goal: [() => m.employer_campaign_setup_goal_title(), () => m.employer_campaign_setup_goal_intro()],
  jobs: [() => m.employer_campaign_step_jobs(), () => m.employer_campaign_setup_jobs_intro()],
  channels: [() => m.employer_campaign_step_channels(), () => m.employer_campaign_setup_channels_intro()],
  launch: [() => m.employer_campaign_step_launch(), () => m.employer_campaign_setup_launch_intro()],
}
const PREVIOUS = { jobs: 'goal', channels: 'jobs', launch: 'channels' }
const NEW_CAMPAIGN = { name: '', status: 'draft', budget_source: 'company', is_continuous: false }
const EMPTY_OVERVIEW = { draft_jobs: [], attachable_jobs: [], campaign_jobs: [], check: null }

/**
 * Wizard thiết lập chiến dịch: 4 bước (thông tin → tin → kênh → kích hoạt), thanh bước theo
 * dữ liệu thật và một hàng nút chung cho mọi bước. Bước nằm trên URL (`?step=`).
 */
export default function CampaignSetupWizard({ publicId }) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const isNew = !publicId
  const campaignQuery = useQuery({ queryKey: campaignKeys.detail(publicId), queryFn: () => getCampaign(publicId), enabled: !isNew })
  const launchQuery = useCampaignLaunch(publicId)
  const channelsQuery = useCampaignChannels(publicId)
  const workspacePath = isNew ? employerAppPath('/chien-dich') : employerAppPath(`/chien-dich/${publicId}`)
  const requested = searchParams.get('step')
  const current = !isNew && SETUP_STEPS.some((step) => step.key === requested) ? requested : 'goal'
  const goTo = (key) => setSearchParams({ step: key }, { replace: true })
  const back = PREVIOUS[current] && (() => goTo(PREVIOUS[current]))
  const campaign = isNew ? NEW_CAMPAIGN : campaignQuery.data
  const overview = isNew ? EMPTY_OVERVIEW : launchQuery.data
  const loading = !isNew && (campaignQuery.isPending || launchQuery.isPending)
  const error = !isNew && (campaignQuery.error || launchQuery.error)

  const header = (
    <PageHeader
      back={workspacePath}
      backLabel={isNew ? m.employer_campaign_setup_back_to_list() : m.employer_campaign_setup_back_to_campaign()}
      title={campaign?.name || m.employer_campaign_setup_title_new()}
      badge={!isNew && campaign && <CampaignStatusBadge status={campaign.status} />}
      description={isNew ? m.employer_campaign_setup_kicker_new() : m.employer_campaign_setup_kicker()}
    />
  )
  if (loading || error) {
    return (
      <Page width="narrow">
        {header}
        {error ? (
          <Alert
            tone="danger"
            title={getApiErrorMessage(error, m.employer_campaign_setup_load_error())}
            action={<Button size="sm" onClick={() => (campaignQuery.error ? campaignQuery.refetch() : launchQuery.refetch())}>{m.employer_campaign_retry()}</Button>}
          />
        ) : <SkeletonText lines={10} />}
      </Page>
    )
  }

  const inSetup = CAMPAIGN_SETUP_STATUSES.includes(campaign.status)
  const [title, intro] = STEP_INTRO[current]
  return (
    <Page width="narrow">
      {header}
      {!inSetup ? (
        <Alert
          tone="info"
          title={m.employer_campaign_setup_not_in_setup()}
          action={<LinkButton size="sm" to={workspacePath}>{m.employer_campaign_setup_open_campaign()}</LinkButton>}
        />
      ) : (
        <>
          <SetupSteps
            steps={SETUP_STEPS}
            states={setupStepStates(campaign, overview, channelsQuery.data?.length || 0)}
            current={current}
            onSelect={goTo}
            locked={isNew}
          />
          <Panel title={title()} description={intro()}>
            {current === 'goal' && (
              <CampaignInfoForm
                campaign={campaign}
                onSaved={(saved) => (isNew
                  ? navigate(employerAppPath(`/chien-dich/${saved.public_id}/thiet-lap?step=jobs`), { replace: true })
                  : goTo('jobs'))}
                renderActions={({ pending }) => (
                  <WizardFooter
                    primary={{
                      type: 'submit',
                      loading: pending,
                      label: isNew ? m.employer_campaign_setup_create_and_continue() : m.employer_campaign_save_and_continue(),
                    }}
                  />
                )}
              />
            )}
            {current === 'jobs' && (
              <CampaignJobSelection
                campaign={campaign}
                overview={overview}
                onSaved={() => goTo('channels')}
                renderActions={({ save, pending, status, ready }) => (
                  <WizardFooter
                    status={status}
                    statusTone={ready ? 'success' : 'warning'}
                    onBack={back}
                    primary={{ label: m.employer_campaign_save_and_continue(), onClick: save, loading: pending }}
                  />
                )}
              />
            )}
            {current === 'channels' && (
              <div className="flex flex-col gap-5">
                <CampaignChannelPicker campaign={campaign} />
                <WizardFooter onBack={back} primary={{ label: m.employer_campaign_setup_continue(), onClick: () => goTo('launch') }} />
              </div>
            )}
            {current === 'launch' && (
              <CampaignLaunchReview
                campaign={campaign}
                overview={overview}
                onGoToStep={goTo}
                onLaunched={() => navigate(workspacePath)}
                renderActions={({ launch, pending, blocked, status, label }) => (
                  <WizardFooter
                    status={status}
                    statusTone={blocked ? 'warning' : 'success'}
                    onBack={back}
                    primary={{ label, onClick: launch, loading: pending, disabled: Boolean(blocked) }}
                  />
                )}
              />
            )}
          </Panel>
        </>
      )}
    </Page>
  )
}
