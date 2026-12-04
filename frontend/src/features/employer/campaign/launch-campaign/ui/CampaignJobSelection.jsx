import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FilePlus2, Inbox, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { useState } from 'react'
import { campaignKeys, saveCampaignLaunchSelection } from '@/entities/campaign/campaign'
import { employerJobPath } from '@/entities/job/job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { useCurrentUrl } from '@/shared/hooks/use-current-url'
import { formatDate } from '@/shared/lib/format'
import { withReturnUrl } from '@/shared/lib/return-url'
import { toast } from '@/shared/lib/toast'
import { Badge, Checkbox, EmptyState, TextLink } from '@/shared/ui/core'
import JobDeadlineFix from './JobDeadlineFix'

const pick = (jobs, action) => new Set(jobs.filter((job) => job.action === action).map((job) => job.public_id))

function JobMeta({ job, badge, targetDate }) {
  const lateDeadline = targetDate && job.deadline && job.deadline > targetDate
  return (
    <span className="mt-1 flex flex-col gap-1">
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
        <Badge tone={badge.tone}>{badge.label}</Badge>
        {job.number_of_vacancies ? <span>{m.employer_campaign_select_vacancies({ count: job.number_of_vacancies })}</span> : null}
        <span>{m.employer_campaign_select_deadline({ date: formatDate(job.deadline, { fallback: m.employer_campaign_select_no_deadline() }) })}</span>
      </span>
      {lateDeadline && (
        <span className="flex items-center gap-1.5 text-xs text-warning">
          <TriangleAlert aria-hidden className="size-3.5 shrink-0" /> {m.employer_campaign_select_late_deadline()}
        </span>
      )}
    </span>
  )
}

function JobGroup({ title, hint, jobs, selected, onToggle, badge, targetDate, campaignId }) {
  // Sửa tin xong quay lại đúng bước này của chiến dịch.
  const here = useCurrentUrl()
  if (!jobs.length) return null
  return (
    <section className="flex flex-col gap-2">
      <div>
        <h3 className="text-[15px] font-semibold text-fg">{title}</h3>
        <p className="text-[13px] text-fg-muted">{hint}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {jobs.map((job) => {
          const titleText = job.title || m.employer_campaign_select_untitled()
          const checked = selected?.has(job.public_id)
          return (
            <li
              key={job.public_id}
              className={`flex flex-col gap-2 rounded-lg border bg-surface px-3.5 py-3 sm:flex-row sm:items-start sm:gap-3 ${checked ? 'border-brand bg-brand-soft/40' : 'border-line'}`}
            >
              <div className="min-w-0 flex-1">
                {onToggle ? (
                  <Checkbox
                    checked={checked}
                    onChange={(next) => onToggle(job.public_id, next)}
                    description={<JobMeta job={job} badge={badge} targetDate={targetDate} />}
                  >
                    <span className="font-medium text-fg">{titleText}</span>
                  </Checkbox>
                ) : (
                  <>
                    <span className="font-medium text-fg">{titleText}</span>
                    <JobMeta job={job} badge={badge} targetDate={targetDate} />
                  </>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                <JobDeadlineFix campaignId={campaignId} job={job} targetDate={targetDate} />
                <TextLink to={withReturnUrl(employerJobPath(job.public_id, '/chinh-sua'), here)} className="text-[13px]">
                  {m.employer_campaign_launch_edit_job()}
                </TextLink>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * Bước chọn tin: tin nháp sẽ đăng, tin đang hiển thị sẽ gắn vào chiến dịch, tin đã thuộc chiến
 * dịch. `renderActions({ save, pending, status, ready })` vẽ hàng nút cuối bước.
 */
export default function CampaignJobSelection({ campaign, overview, onSaved, renderActions }) {
  const queryClient = useQueryClient()
  const [publish, setPublish] = useState(() => pick(overview.draft_jobs, 'publish'))
  const [attach, setAttach] = useState(() => pick(overview.attachable_jobs, 'attach'))
  const toggle = (setter) => (publicId, checked) => setter((current) => {
    const next = new Set(current)
    if (checked) next.add(publicId)
    else next.delete(publicId)
    return next
  })
  const mutation = useMutation({
    mutationFn: () => saveCampaignLaunchSelection(campaign.public_id, { publishJobIds: [...publish], attachJobIds: [...attach] }),
    onSuccess: (data) => {
      queryClient.setQueryData(campaignKeys.launch(campaign.public_id), data)
      toast.success(m.employer_campaign_select_saved())
      onSaved?.(data)
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_campaign_select_save_error())),
  })
  const targetDate = campaign.is_continuous ? null : campaign.target_date
  const here = useCurrentUrl()
  const chosen = [
    ...overview.draft_jobs.filter((job) => publish.has(job.public_id)),
    ...overview.attachable_jobs.filter((job) => attach.has(job.public_id)),
    ...overview.campaign_jobs,
  ]
  const headcount = chosen.reduce((sum, job) => sum + (job.number_of_vacancies || 0), 0)
  const hasAnyJob = overview.draft_jobs.length + overview.attachable_jobs.length + overview.campaign_jobs.length > 0
  const status = chosen.length
    ? `${m.employer_campaign_select_total({ count: chosen.length })}${headcount ? m.employer_campaign_select_total_headcount({ count: headcount }) : ''}`
    : m.employer_campaign_select_none()

  return (
    <div className="flex flex-col gap-5">
      <Link
        to={withReturnUrl(`${employerAppPath('/tin-tuyen-dung/tao-moi')}?campaign=${campaign.public_id}`, here)}
        className="flex items-start gap-3 rounded-lg border border-dashed border-line-strong bg-subtle px-4 py-3.5 !text-fg transition-colors hover:border-brand hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-strong"><FilePlus2 aria-hidden className="size-[18px]" /></span>
        <span>
          <span className="block text-[15px] font-semibold">{m.employer_campaign_select_create_title()}</span>
          <span className="mt-0.5 block text-[13px] text-fg-muted">
            {m.employer_campaign_select_create_prefix()}
            <strong className="font-semibold text-fg">{m.employer_campaign_select_save_draft()}</strong>
            {m.employer_campaign_select_create_suffix()}
          </span>
        </span>
      </Link>

      {hasAnyJob ? (
        <>
          <JobGroup
            title={m.employer_campaign_select_drafts_title()}
            hint={m.employer_campaign_select_drafts_hint()}
            jobs={overview.draft_jobs}
            selected={publish}
            onToggle={toggle(setPublish)}
            badge={{ label: m.employer_campaign_jobs_status_draft(), tone: 'neutral' }}
            targetDate={targetDate}
            campaignId={campaign.public_id}
          />
          <JobGroup
            title={m.employer_campaign_select_live_title()}
            hint={m.employer_campaign_select_live_hint()}
            jobs={overview.attachable_jobs}
            selected={attach}
            onToggle={toggle(setAttach)}
            badge={{ label: m.employer_campaign_select_live_badge(), tone: 'success' }}
            targetDate={targetDate}
            campaignId={campaign.public_id}
          />
          <JobGroup
            title={m.employer_campaign_select_attached_title()}
            hint={m.employer_campaign_select_attached_hint()}
            jobs={overview.campaign_jobs}
            badge={{ label: m.employer_campaign_jobs_status_active(), tone: 'success' }}
          />
        </>
      ) : (
        <EmptyState compact icon={<Inbox />} description={m.employer_campaign_select_empty()} />
      )}

      {renderActions?.({ save: () => mutation.mutate(), pending: mutation.isPending, status, ready: chosen.length > 0 })}
    </div>
  )
}
