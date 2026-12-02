import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, CirclePause, CirclePlay, CircleStop, Ellipsis } from 'lucide-react'
import { useState } from 'react'
import { campaignKeys, changeCampaignStatus, getCampaignPauseImpact } from '@/entities/campaign/campaign'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Alert, Button, Dialog, Field, IconButton, Input, Menu, SkeletonText } from '@/shared/ui/core'

// Kết thúc chiến dịch đóng mọi tin đang tuyển; hủy lịch đưa chiến dịch về nháp.
const END_ACTIONS = {
  completed: {
    title: () => m.employer_campaign_lifecycle_complete_title(),
    okText: () => m.employer_campaign_lifecycle_complete_ok(),
    description: () => m.employer_campaign_lifecycle_complete_description(),
    success: () => m.employer_campaign_lifecycle_complete_success(),
    icon: <CircleCheck aria-hidden />,
  },
  cancelled: {
    title: () => m.employer_campaign_lifecycle_cancel_title(),
    okText: () => m.employer_campaign_lifecycle_cancel_title(),
    description: () => m.employer_campaign_lifecycle_cancel_description(),
    success: () => m.employer_campaign_lifecycle_cancel_success(),
    icon: <CircleStop aria-hidden />,
    danger: true,
  },
  draft: {
    title: () => m.employer_campaign_lifecycle_unschedule_title(),
    okText: () => m.employer_campaign_lifecycle_unschedule_ok(),
    description: () => m.employer_campaign_lifecycle_unschedule_description(),
    success: () => m.employer_campaign_lifecycle_unschedule_success(),
    icon: <CircleStop aria-hidden />,
    danger: true,
  },
}
const END_OPTIONS = {
  draft: ['cancelled'],
  scheduled: ['draft', 'cancelled'],
  active: ['completed', 'cancelled'],
  paused: ['completed', 'cancelled'],
}

// Dừng chiến dịch ẩn các tin đang công khai: hộp thoại nêu tác động và bắt gõ lại mã chiến dịch.
function PauseDialog({ campaign, open, pending, onClose, onConfirm }) {
  const [code, setCode] = useState('')
  const impactQuery = useQuery({
    queryKey: campaignKeys.pauseImpact(campaign.public_id),
    queryFn: () => getCampaignPauseImpact(campaign.public_id),
    enabled: open,
  })
  const impact = impactQuery.data
  const close = () => {
    setCode('')
    onClose()
  }
  return (
    <Dialog
      open={open}
      onClose={close}
      dismissible={!pending}
      title={m.employer_campaign_lifecycle_pause_title()}
      footer={(
        <>
          <Button disabled={pending} onClick={close}>{m.employer_campaign_cancel()}</Button>
          <Button
            variant="primary"
            danger
            loading={pending}
            disabled={code !== campaign.public_id || impactQuery.isPending}
            onClick={() => onConfirm(code)}
          >
            {m.employer_campaign_lifecycle_pause_ok()}
          </Button>
        </>
      )}
    >
      {impactQuery.isPending ? <SkeletonText lines={4} /> : (
        <div className="flex flex-col gap-4">
          <Alert tone="warning" title={m.employer_campaign_lifecycle_pause_impact({ count: impact?.active_public_job_count || 0 })}>
            {m.employer_campaign_lifecycle_pause_impact_description()}
          </Alert>
          {impact?.active_public_jobs?.length > 0 && (
            <ul className="divide-y divide-line rounded-lg border border-line text-sm">
              {impact.active_public_jobs.map((job) => (
                <li key={job.public_id} className="flex flex-wrap items-baseline gap-x-2 px-3 py-2">
                  <strong className="font-medium text-fg">{job.title}</strong>
                  {job.code && <code className="text-xs text-fg-subtle">{job.code}</code>}
                </li>
              ))}
            </ul>
          )}
          <Field label={<>{m.employer_campaign_lifecycle_code_prefix()}<strong>{campaign.public_id}</strong>{m.employer_campaign_lifecycle_code_suffix()}</>}>
            <Input value={code} autoComplete="off" spellCheck={false} onChange={(event) => setCode(event.target.value)} />
          </Field>
        </div>
      )}
    </Dialog>
  )
}

/** Thao tác vòng đời: "Mở lại" là nút chính khi tạm dừng, còn lại gom trong menu "…". */
export default function CampaignLifecycleActions({ campaign }) {
  const [pauseOpen, setPauseOpen] = useState(false)
  const queryClient = useQueryClient()
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const mutation = useMutation({
    mutationFn: ({ status, code }) => changeCampaignStatus(campaign.public_id, status, code),
    onSuccess: (_, { status }) => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.all })
      setPauseOpen(false)
      message.success(END_ACTIONS[status]?.success()
        || (status === 'active' ? m.employer_campaign_lifecycle_resumed() : m.employer_campaign_lifecycle_paused()))
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_campaign_lifecycle_status_error())),
  })
  const confirmEnd = (status) => {
    const action = END_ACTIONS[status]
    requestConfirmation({
      title: action.title(),
      description: action.description(),
      confirmText: action.okText(),
      cancelText: m.employer_campaign_close(),
      danger: Boolean(action.danger),
      onConfirm: () => mutation.mutateAsync({ status }),
      // Lỗi đã báo bằng toast trong onError; giữ hộp mở để thử lại.
      onConfirmError: () => {},
    })
  }
  const items = [
    campaign.status === 'active' && {
      key: 'pause',
      label: m.employer_campaign_lifecycle_pause(),
      icon: <CirclePause aria-hidden />,
      onSelect: () => setPauseOpen(true),
    },
    ...(END_OPTIONS[campaign.status] || []).map((status) => ({
      key: status,
      label: END_ACTIONS[status].okText(),
      icon: END_ACTIONS[status].icon,
      danger: END_ACTIONS[status].danger,
      onSelect: () => confirmEnd(status),
    })),
  ].filter(Boolean)

  return (
    <>
      {campaign.status === 'paused' && (
        <Button
          variant="primary"
          icon={<CirclePlay aria-hidden />}
          loading={mutation.isPending && mutation.variables?.status === 'active'}
          onClick={() => mutation.mutate({ status: 'active' })}
        >
          {m.employer_campaign_lifecycle_resume()}
        </Button>
      )}
      {items.length > 0 && (
        <Menu
          items={items}
          trigger={<IconButton label={m.employer_campaign_lifecycle_more()} variant="secondary"><Ellipsis aria-hidden /></IconButton>}
        />
      )}
      {campaign.status === 'active' && (
        <PauseDialog
          campaign={campaign}
          open={pauseOpen}
          pending={mutation.isPending}
          onClose={() => setPauseOpen(false)}
          onConfirm={(code) => mutation.mutate({ status: 'paused', code })}
        />
      )}
      {confirmationModal}
    </>
  )
}
