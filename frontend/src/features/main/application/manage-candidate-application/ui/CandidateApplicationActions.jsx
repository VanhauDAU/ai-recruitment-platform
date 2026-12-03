import { BellIcon, Undo2Icon } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  applicationKeys,
  remindRecruiterOfApplication,
  withdrawCandidateApplication,
} from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { formatDayMonthYear } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Button, Tooltip } from '@/shared/ui/core'

/** Remind the recruiter or withdraw one application, as its `actions` allow. */
export default function CandidateApplicationActions({ application }) {
  const queryClient = useQueryClient()
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const actions = application.actions || {}
  const replaceCached = (saved) => queryClient.setQueryData(
    applicationKeys.candidateList,
    (current = []) => current.map((item) => (item.public_id === saved.public_id ? saved : item)),
  )
  const withdraw = useMutation({
    mutationFn: () => withdrawCandidateApplication(application.public_id),
    onSuccess: (saved) => {
      replaceCached(saved)
      toast.success('Đã rút CV.')
    },
  })
  const remind = useMutation({
    mutationFn: () => remindRecruiterOfApplication(application.public_id),
    onSuccess: (saved) => {
      replaceCached(saved)
      toast.success('ProCV đã nhắc nhà tuyển dụng phản hồi hồ sơ của bạn.')
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'Chưa thể nhắc nhà tuyển dụng lúc này.')),
  })

  const remindLater = !actions.remind && actions.remind_available_at
  if (!actions.withdraw && !actions.remind && !remindLater) return null
  return (
    <div className="flex flex-wrap gap-2">
      {(actions.remind || remindLater) && (
        <Tooltip content={remindLater ? `Bạn có thể nhắc từ ${formatDayMonthYear(actions.remind_available_at, { time: true, timeFirst: true })}` : null}>
          <Button
            size="xs"
            icon={<BellIcon aria-hidden="true" />}
            disabled={!actions.remind}
            loading={remind.isPending}
            onClick={() => remind.mutate()}
          >
            Nhắc NTD
          </Button>
        </Tooltip>
      )}
      {actions.withdraw && (
        <Button
          size="xs"
          danger
          icon={<Undo2Icon aria-hidden="true" />}
          onClick={() => requestConfirmation({
            title: 'Rút CV ứng tuyển',
            description: `Nhà tuyển dụng sẽ không xử lý hồ sơ của bạn cho vị trí ${application.job_title} nữa. Bạn có thể ứng tuyển lại sau.`,
            confirmText: 'Rút CV',
            cancelText: 'Giữ CV',
            danger: true,
            onConfirm: () => withdraw.mutateAsync(),
            onConfirmError: (error) => toast.error(getApiErrorMessage(error, 'Không thể rút CV lúc này.')),
          })}
        >
          Rút CV
        </Button>
      )}
      {confirmationModal}
    </div>
  )
}
