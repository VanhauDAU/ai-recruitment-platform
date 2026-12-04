import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, CircleAlert } from 'lucide-react'
import { useState } from 'react'
import { campaignKeys, launchCampaign } from '@/entities/campaign/campaign'
import { employerJobPath, getJobPostingContext, jobKeys } from '@/entities/job/job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { useCurrentUrl } from '@/shared/hooks/use-current-url'
import { formatDate } from '@/shared/lib/format'
import { withReturnUrl } from '@/shared/lib/return-url'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { toast } from '@/shared/lib/toast'
import { Alert, Button, Checkbox, Field, LinkButton, RadioGroup } from '@/shared/ui/core'
import { CHECK_STEP, jobSelection, SETUP_STEPS } from '../lib/setup-steps'
import JobDeadlineFix from './JobDeadlineFix'

const STEP_TITLES = Object.fromEntries(SETUP_STEPS.map((step) => [step.key, step.title]))

function FixAction({ item, onGoToStep }) {
  const step = CHECK_STEP[item.code]
  if (step) return <Button size="sm" onClick={() => onGoToStep?.(step)}>{m.employer_campaign_launch_fix_in_step({ step: STEP_TITLES[step] })}</Button>
  if (item.code === 'publication') return <LinkButton size="sm" variant="link" to={EMPLOYER_VERIFY_URL}>{m.employer_campaign_launch_account_requirements()}</LinkButton>
  return null
}

// Một dòng của danh sách việc còn thiếu: điều kiện chưa đạt hoặc tin có vấn đề.
function TodoItem({ title, detail, action }) {
  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:gap-3">
      <CircleAlert aria-hidden className="mt-0.5 hidden size-4 shrink-0 text-warning sm:block" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium text-fg">{title}</span>
        {detail && <span className="text-[13px] text-fg-muted">{detail}</span>}
      </span>
      {action}
    </li>
  )
}

/**
 * Bước kích hoạt: việc còn thiếu (dẫn về đúng bước sửa), cách kích hoạt, cam kết.
 * `renderActions({ launch, pending, blocked, status, label })` vẽ hàng nút cuối bước.
 */
export default function CampaignLaunchReview({ campaign, overview, onLaunched, onGoToStep, renderActions }) {
  const queryClient = useQueryClient()
  const here = useCurrentUrl()
  const [mode, setMode] = useState(campaign.status === 'scheduled' && overview.can_schedule ? 'scheduled' : 'now')
  const [accepted, setAccepted] = useState(false)
  const contextQuery = useQuery({ queryKey: jobKeys.postingContext, queryFn: getJobPostingContext })
  const check = overview.check || { ready: false, items: [], job_problems: [] }
  const failing = check.items.filter((item) => !item.ok)
  const passing = check.items.filter((item) => item.ok)
  const selection = jobSelection(overview)
  const startDate = formatDate(campaign.start_date, { fallback: '' })
  const mutation = useMutation({
    mutationFn: () => launchCampaign(campaign.public_id, { mode, acceptedStatementVersion: overview.statement_version }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.all })
      queryClient.invalidateQueries({ queryKey: jobKeys.all })
      toast.success(result.status === 'scheduled'
        ? m.employer_campaign_launch_scheduled_success({ date: startDate })
        : m.employer_campaign_launch_success(), toastSoundOptions('celebrate'))
      onLaunched?.(result)
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_campaign_launch_error()), { duration: 6 }),
  })
  const jobProblems = [...check.job_problems, ...(mutation.error?.response?.data?.jobs || [])]
  const todoCount = failing.length + jobProblems.length
  const blocked = !check.ready
    ? m.employer_campaign_launch_blocked_todo({ count: Math.max(todoCount, 1) })
    : !accepted ? m.employer_campaign_launch_blocked_commit() : ''
  const effects = [
    selection.toPublish && m.employer_campaign_launch_effect_publish({ count: selection.toPublish }),
    selection.toAttach && m.employer_campaign_launch_effect_attach({ count: selection.toAttach }),
  ].filter(Boolean)

  return (
    <div className="flex flex-col gap-5">
      {overview.last_error?.error && (
        <Alert tone="danger" title={m.employer_campaign_launch_last_error()}>
          {getApiErrorMessage({ response: { data: overview.last_error.error } }, m.employer_campaign_launch_check_below())}
        </Alert>
      )}

      {todoCount > 0 ? (
        <section aria-labelledby="launch-todo-title" className="overflow-hidden rounded-lg border border-warning/40 bg-warning-soft/40">
          <h3 id="launch-todo-title" className="border-b border-warning/30 px-4 py-2.5 text-sm font-semibold text-fg">
            {m.employer_campaign_launch_todo_title({ count: todoCount })}
          </h3>
          <ul className="divide-y divide-warning/20">
            {failing.map((item) => (
              <TodoItem key={item.code} title={item.label} detail={item.detail} action={<FixAction item={item} onGoToStep={onGoToStep} />} />
            ))}
            {jobProblems.map((job) => (
              <TodoItem
                key={job.public_id}
                title={job.title || job.public_id}
                detail={job.problems?.join(' ') || getApiErrorMessage({ response: { data: job.error } }, '')}
                action={(
                  <span className="flex shrink-0 flex-wrap items-center gap-2">
                    <JobDeadlineFix campaignId={campaign.public_id} job={job} targetDate={campaign.is_continuous ? null : campaign.target_date} />
                    <LinkButton size="sm" variant="link" to={withReturnUrl(employerJobPath(job.public_id, '/chinh-sua'), here)}>{m.employer_campaign_launch_edit_job()}</LinkButton>
                  </span>
                )}
              />
            ))}
          </ul>
        </section>
      ) : (
        <Alert tone="success" title={m.employer_campaign_launch_all_met()}>{m.employer_campaign_launch_all_met_description()}</Alert>
      )}

      {passing.length > 0 && (
        <details className="text-[13px]">
          <summary className="cursor-pointer font-medium text-success">{m.employer_campaign_launch_passed({ count: passing.length })}</summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {passing.map((item) => (
              <li key={item.code} className="flex items-center gap-2 text-fg-muted"><Check aria-hidden className="size-4 text-success" />{item.label}</li>
            ))}
          </ul>
        </details>
      )}

      <Field label={m.employer_campaign_launch_modes()} group>
        <RadioGroup
          variant="card"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'now', label: m.employer_campaign_launch_now(), description: m.employer_campaign_launch_now_text() },
            {
              value: 'scheduled',
              disabled: !overview.can_schedule,
              label: overview.can_schedule ? m.employer_campaign_launch_schedule_on({ date: startDate }) : m.employer_campaign_launch_schedule(),
              description: overview.can_schedule ? m.employer_campaign_launch_schedule_text() : m.employer_campaign_launch_schedule_disabled(),
            },
          ]}
        />
      </Field>

      {effects.length > 0 && (
        <p className="border-l-2 border-brand pl-3 text-sm text-fg">
          {m.employer_campaign_launch_effects({ effects: effects.join(m.employer_campaign_launch_and()) })}
        </p>
      )}

      <div className="rounded-lg bg-subtle px-4 py-3">
        <Checkbox checked={accepted} onChange={setAccepted}>
          <span className="text-[13px] text-fg">{contextQuery.data?.responsibility_statement?.text || m.employer_campaign_launch_commitment()}</span>
        </Checkbox>
      </div>

      {renderActions?.({
        launch: () => mutation.mutate(),
        pending: mutation.isPending,
        blocked,
        status: blocked || (mode === 'scheduled' ? m.employer_campaign_launch_ready_schedule() : m.employer_campaign_launch_ready_now()),
        label: mode === 'scheduled' ? m.employer_campaign_launch_schedule_button() : m.employer_campaign_launch_button(),
      })}
    </div>
  )
}
