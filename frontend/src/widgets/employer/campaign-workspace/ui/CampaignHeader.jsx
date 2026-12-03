import { Globe, PenLine, Plus, Settings } from 'lucide-react'
import { CAMPAIGN_SETUP_STATUSES, campaignPeriodLabel, CampaignStatusBadge } from '@/entities/campaign/campaign'
import { CampaignReportExport } from '@/features/employer/campaign/export-campaign-report'
import { CampaignLifecycleActions } from '@/features/employer/campaign/manage-campaigns'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatMoney, formatNumber } from '@/shared/lib/format'
import HelpTip from '@/shared/ui/HelpTip'
import { Button, LinkButton, TextLink } from '@/shared/ui/core'
import { PageHeader } from '@/shared/ui/layout'
import { explainLabel } from './campaign-overview-options'

function budgetLabel(campaign) {
  if (!campaign.budget_max) return m.employer_campaign_hero_not_set()
  const max = formatMoney(campaign.budget_max)
  return campaign.budget_min
    ? m.employer_campaign_hero_budget_range({ min: formatMoney(campaign.budget_min), max })
    : m.employer_campaign_hero_budget_max({ max })
}

function facts(campaign) {
  return [
    {
      label: m.employer_campaign_health_target(),
      value: campaign.job_count
        ? m.employer_campaign_hero_headcount({ headcount: campaign.headcount, count: campaign.job_count })
        : m.employer_campaign_hero_no_jobs(),
      help: m.employer_campaign_hero_target_help(),
    },
    { label: m.employer_campaign_hero_period(), value: campaignPeriodLabel(campaign) },
    { label: m.employer_campaign_health_budget_title(), value: budgetLabel(campaign) },
    {
      label: m.employer_campaign_hero_run_days(),
      value: campaign.active_days == null
        ? m.employer_campaign_hero_not_launched()
        : m.employer_campaign_hero_days({ count: formatNumber(campaign.active_days) }),
      help: m.employer_campaign_hero_run_days_help(),
    },
  ]
}

// Việc chính theo trạng thái; thao tác vòng đời nằm trong menu của CampaignLifecycleActions.
function PrimaryAction({ campaign }) {
  if (CAMPAIGN_SETUP_STATUSES.includes(campaign.status)) {
    return (
      <LinkButton variant="primary" icon={<Settings aria-hidden />} to={employerAppPath(`/chien-dich/${campaign.public_id}/thiet-lap`)}>
        {campaign.status === 'scheduled' ? m.employer_campaign_hero_view_schedule() : m.employer_campaign_hero_continue_setup()}
      </LinkButton>
    )
  }
  if (campaign.status !== 'active') return null
  return (
    <LinkButton variant="primary" icon={<Plus aria-hidden />} to={`${employerAppPath('/tin-tuyen-dung/tao-moi')}?campaign=${campaign.public_id}`}>
      {m.employer_campaign_hero_post_more()}
    </LinkButton>
  )
}

/** Đầu trang chiến dịch: quay lại danh sách, tên, trạng thái, mã, hành động và bốn con số nhận diện. */
export default function CampaignHeader({ campaign, onEdit }) {
  const ended = ['completed', 'cancelled'].includes(campaign.status)
  const landing = campaign.slug && campaign.status !== 'draft' && campaign.landing_enabled !== false
  return (
    <div data-testid="campaign-hero" className="flex flex-col gap-4">
      <PageHeader
        back={employerAppPath('/chien-dich')}
        backLabel={m.employer_campaign_setup_back_to_list()}
        title={campaign.name}
        badge={<CampaignStatusBadge status={campaign.status} />}
        meta={(
          <>
            <span className="font-mono text-xs">{campaign.public_id}</span>
            {landing && (
              <TextLink href={`/tuyen-dung/${campaign.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1">
                <Globe aria-hidden className="size-3.5" /> {m.employer_campaign_hero_view_landing()}
              </TextLink>
            )}
          </>
        )}
        actions={(
          <>
            <PrimaryAction campaign={campaign} />
            {!ended && <Button icon={<PenLine aria-hidden />} onClick={onEdit}>{m.employer_campaign_hero_edit()}</Button>}
            <CampaignReportExport campaign={campaign} />
            <CampaignLifecycleActions campaign={campaign} />
          </>
        )}
      />
      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface lg:grid-cols-4">
        {facts(campaign).map((fact, index) => (
          <div key={fact.label} className={`border-line px-4 py-3 ${index % 2 ? 'border-l' : ''} ${index > 1 ? 'border-t lg:border-t-0' : ''} ${index === 2 ? 'lg:border-l' : ''}`}>
            <dt className="text-xs text-fg-muted">
              {fact.label}
              {fact.help && <HelpTip label={explainLabel(fact.label)}>{fact.help}</HelpTip>}
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-fg">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
