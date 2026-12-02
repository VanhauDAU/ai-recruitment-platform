// Ô của bảng chiến dịch (trang danh sách).
import { campaignUnviewedCount } from '@/entities/campaign/campaign'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { Avatar, Badge, Progress, TextLink, Tooltip } from '@/shared/ui/core'

// Trạng thái tin trong chiến dịch, theo thứ tự chủ tin cần xử lý.
const JOB_STATES = [
  { key: 'active_job_count', label: () => m.employer_campaign_jobs_status_active(), tone: 'success' },
  { key: 'expired_job_count', label: () => m.employer_campaign_jobs_expired(), tone: 'warning' },
  { key: 'hidden_job_count', label: () => m.employer_campaign_jobs_hidden(), tone: 'danger' },
  { key: 'draft_job_count', label: () => m.employer_campaign_jobs_status_draft(), tone: 'neutral' },
]

// Progress tone brand đang ra màu --ds-progress (tím): đặt lại biến cho thanh màu thương hiệu.
const BRAND_PROGRESS = { '--ds-progress': 'var(--ds-brand)' }
const count = (value) => Number(value) || 0
const detailPath = (campaign, suffix = '') => employerAppPath(`/chien-dich/${campaign.public_id}${suffix}`)

export function CampaignCell({ campaign }) {
  const activity = campaign.last_activity
  return (
    <div className="min-w-0">
      <TextLink to={detailPath(campaign)} quiet className="font-semibold">{campaign.name}</TextLink>
      <p className="mt-0.5 text-[12.5px] text-fg-subtle">
        {activity?.label || m.employer_campaign_list_activity_fallback()}
        {activity?.occurred_at && <time dateTime={activity.occurred_at}> · {formatDateTime(activity.occurred_at)}</time>}
      </p>
    </div>
  )
}

export function JobsCell({ campaign }) {
  const total = count(campaign.job_count)
  if (!total) return <span className="text-fg-subtle">{m.employer_campaign_hero_no_jobs()}</span>
  const states = JOB_STATES.filter((item) => count(campaign[item.key]) > 0)
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="font-medium">{m.employer_campaign_jobs_summary_total({ count: formatNumber(total) })}</span>
      {states.length > 0 && (
        <span className="flex flex-wrap gap-1">
          {states.map((item) => <Badge key={item.key} tone={item.tone}>{item.label()} {formatNumber(campaign[item.key])}</Badge>)}
        </span>
      )}
    </div>
  )
}

export function CandidatesCell({ campaign, candidateDataAccess }) {
  const candidates = count(campaign.candidate_count)
  if (!candidates) return <span className="text-fg-subtle">{m.employer_campaign_candidates_none()}</span>
  const applications = campaign.application_pair_count ?? campaign.application_submission_count ?? campaign.application_count
  const unviewed = campaignUnviewedCount(campaign)
  const previews = candidateDataAccess ? (campaign.candidate_previews || []).slice(0, 3) : []
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="flex flex-wrap items-center gap-1.5">
        {previews.length > 0 && (
          <span className="hidden -space-x-1.5 sm:flex" aria-hidden>
            {previews.map((candidate) => (
              <Avatar key={candidate.public_id} src={candidate.avatar_url || undefined} name={candidate.full_name} size="xs" className="ring-2 ring-surface" />
            ))}
          </span>
        )}
        <span className="font-medium">{m.employer_campaign_candidates_count({ count: formatNumber(candidates) })}</span>
        {unviewed > 0 && <Badge tone="brand">{m.employer_campaign_list_new_count({ count: formatNumber(unviewed) })}</Badge>}
      </span>
      <span className="text-[12.5px] text-fg-subtle">{m.employer_campaign_candidates_applications({ count: formatNumber(applications) })}</span>
    </div>
  )
}

export function HiredCell({ campaign }) {
  const hired = count(campaign.accepted_count)
  const target = count(campaign.headcount)
  if (!target) return <span className={hired ? 'font-medium' : 'text-fg-subtle'}>{m.employer_campaign_list_hired_no_target({ count: formatNumber(hired) })}</span>
  const label = m.employer_campaign_list_hired({ hired: formatNumber(hired), target: formatNumber(target) })
  return (
    <Tooltip content={m.employer_campaign_list_progress_tooltip()}>
      <div tabIndex={0} className="flex min-w-28 flex-col gap-1.5 rounded-sm">
        <span className="font-medium">{label}</span>
        <div style={BRAND_PROGRESS}><Progress value={(hired / target) * 100} tone={hired >= target ? 'success' : 'brand'} label={label} /></div>
      </div>
    </Tooltip>
  )
}

