import { FileX, Plus, X } from 'lucide-react'
import { employerJobPath } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { useCurrentUrl } from '@/shared/hooks/use-current-url'
import { withReturnUrl } from '@/shared/lib/return-url'
import { toast } from '@/shared/lib/toast'
import { Button, EmptyState, IconButton, TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { jobSelection, launchPlan, planPayload } from '../lib/launch-plan'
import { useLaunchSelection } from '../model/use-launch-selection'
import JobDeadlineFix from './JobDeadlineFix'
import LaunchJobMeta from './LaunchJobMeta'

const ROLES = {
  publish: { label: () => m.employer_campaign_plan_role_publish(), tone: 'info' },
  attach: { label: () => m.employer_campaign_plan_role_attach(), tone: 'success' },
  already: { label: () => m.employer_campaign_jobs_status_active(), tone: 'success' },
  idle: { label: () => m.employer_campaign_plan_role_idle(), tone: 'neutral' },
}

/**
 * Tab Tin tuyển dụng của chiến dịch chưa chạy: tin sẽ đăng/gắn khi kích hoạt, tin đã chạy và tin
 * nháp đã bỏ ra khỏi kế hoạch. Sửa tin, sửa hạn nộp, bỏ hoặc đưa lại vào kế hoạch ngay tại đây.
 */
export default function CampaignLaunchJobs({ campaign, overview, onAddJob }) {
  const here = useCurrentUrl()
  const selection = useLaunchSelection(campaign.public_id, {
    onSuccess: (_data, { notice }) => toast.success(notice),
  })
  const plan = launchPlan(overview)
  const summary = jobSelection(overview)
  const problems = Object.fromEntries((overview.check?.job_problems || []).map((job) => [job.public_id, job.problems || []]))
  const targetDate = campaign.is_continuous ? null : campaign.target_date
  const save = (change, notice) => selection.mutate({ ...planPayload(overview, change), notice })
  const rows = [
    ...plan.publish.map((job) => ({ job, role: 'publish' })),
    ...plan.attach.map((job) => ({ job, role: 'attach' })),
    ...plan.already.map((job) => ({ job, role: 'already' })),
    ...plan.idleDrafts.map((job) => ({ job, role: 'idle' })),
  ]
  const addJob = <Button size="sm" variant="primary" icon={<Plus aria-hidden />} onClick={onAddJob}>{m.employer_campaign_jobs_add()}</Button>

  return (
    <Panel
      title={m.employer_campaign_plan_title()}
      description={summary.total
        ? `${m.employer_campaign_select_total({ count: summary.total })}${summary.headcount ? m.employer_campaign_select_total_headcount({ count: summary.headcount }) : ''}`
        : m.employer_campaign_plan_description()}
      actions={addJob}
    >
      {rows.length ? (
        <ul className="flex flex-col gap-2">
          {rows.map(({ job, role }) => {
            const title = job.title || m.employer_campaign_select_untitled()
            return (
              <li
                key={job.public_id}
                className={`flex flex-col gap-2 rounded-lg border px-3.5 py-3 sm:flex-row sm:items-start sm:gap-3 ${role === 'idle' ? 'border-dashed border-line bg-subtle' : 'border-line bg-surface'}`}
              >
                <div className="min-w-0 flex-1">
                  <span className="font-medium text-fg">{title}</span>
                  <LaunchJobMeta job={job} badge={{ label: ROLES[role].label(), tone: ROLES[role].tone }} targetDate={targetDate} problems={problems[job.public_id]} />
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2">
                  <JobDeadlineFix campaignId={campaign.public_id} job={job} targetDate={targetDate} />
                  <TextLink to={withReturnUrl(employerJobPath(job.public_id, '/chinh-sua'), here)} className="text-[13px]">
                    {m.employer_campaign_launch_edit_job()}
                  </TextLink>
                  {role === 'idle' && (
                    <Button size="sm" disabled={selection.isPending} onClick={() => save({ add: { publish: [job.public_id], attach: [] } }, m.employer_campaign_plan_added({ count: 1 }))}>
                      {m.employer_campaign_plan_include()}
                    </Button>
                  )}
                  {(role === 'publish' || role === 'attach') && (
                    <IconButton
                      size="sm"
                      label={m.employer_campaign_plan_remove({ title })}
                      disabled={selection.isPending}
                      onClick={() => save({ remove: [job.public_id] }, m.employer_campaign_plan_removed())}
                    >
                      <X aria-hidden />
                    </IconButton>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState compact icon={<FileX />} title={m.employer_campaign_jobs_empty()} description={m.employer_campaign_plan_empty()} action={addJob} />
      )}
    </Panel>
  )
}
