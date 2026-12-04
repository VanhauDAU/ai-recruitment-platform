import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { campaignKeys, launchCampaign } from '@/entities/campaign/campaign'
import { getJobPostingContext, jobKeys } from '@/entities/job/job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDate } from '@/shared/lib/format'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { toast } from '@/shared/lib/toast'
import { Alert, Button, Checkbox, Dialog, Field, RadioGroup } from '@/shared/ui/core'
import { jobSelection } from '../lib/launch-plan'

/**
 * Kích hoạt chiến dịch chưa chạy: chạy ngay hoặc lên lịch theo ngày bắt đầu, kèm cam kết nội dung.
 * Còn điều kiện chưa đạt thì chỉ báo số việc; NTD sửa ở danh sách kiểm tra trên trang.
 */
export default function CampaignLaunchDialog({ campaign, overview, open, onClose }) {
  const queryClient = useQueryClient()
  const [mode, setMode] = useState(campaign.status === 'scheduled' && overview.can_schedule ? 'scheduled' : 'now')
  const [accepted, setAccepted] = useState(false)
  const contextQuery = useQuery({ queryKey: jobKeys.postingContext, queryFn: getJobPostingContext, enabled: open })
  const check = overview.check || { ready: false, items: [], job_problems: [] }
  const todo = check.items.filter((item) => !item.ok).length + check.job_problems.length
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
      onClose()
    },
    onError: (error) => {
      // Danh sách kiểm tra trên trang cần số liệu mới (tin vừa lỗi, lượt đăng còn lại).
      queryClient.invalidateQueries({ queryKey: campaignKeys.launch(campaign.public_id) })
      toast.error(getApiErrorMessage(error, m.employer_campaign_launch_error()), { duration: 6 })
    },
  })
  const failedJobs = mutation.error?.response?.data?.jobs || []
  const effects = [
    selection.toPublish && m.employer_campaign_launch_effect_publish({ count: selection.toPublish }),
    selection.toAttach && m.employer_campaign_launch_effect_attach({ count: selection.toAttach }),
  ].filter(Boolean)
  const close = () => {
    mutation.reset()
    setAccepted(false)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      dismissible={!mutation.isPending}
      size="lg"
      title={m.employer_campaign_launch_button()}
      description={campaign.name}
      footer={(
        <>
          <Button disabled={mutation.isPending} onClick={close}>{m.employer_campaign_close()}</Button>
          <Button variant="primary" loading={mutation.isPending} disabled={!check.ready || !accepted} onClick={() => mutation.mutate()}>
            {mode === 'scheduled' ? m.employer_campaign_launch_schedule_button() : m.employer_campaign_launch_button()}
          </Button>
        </>
      )}
    >
      <div className="flex flex-col gap-4">
        {!check.ready && (
          <Alert tone="warning" title={m.employer_campaign_launch_blocked_todo({ count: Math.max(todo, 1) })}>
            {m.employer_campaign_launch_fix_on_page()}
          </Alert>
        )}
        {failedJobs.length > 0 && (
          <Alert tone="danger" title={m.employer_campaign_launch_failed_jobs()}>
            <ul className="mt-1 flex flex-col gap-1">
              {failedJobs.map((job) => (
                <li key={job.public_id}>
                  <strong className="font-medium">{job.title || job.public_id}</strong>: {getApiErrorMessage({ response: { data: job.error } }, '')}
                </li>
              ))}
            </ul>
          </Alert>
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
          <Checkbox checked={accepted} onChange={setAccepted} disabled={!check.ready}>
            <span className="text-[13px] text-fg">{contextQuery.data?.responsibility_statement?.text || m.employer_campaign_launch_commitment()}</span>
          </Checkbox>
        </div>
      </div>
    </Dialog>
  )
}
