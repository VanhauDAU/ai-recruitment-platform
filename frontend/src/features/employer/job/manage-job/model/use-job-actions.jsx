import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  closeEmployerJob,
  deleteEmployerJob,
  duplicateEmployerJob,
  jobDisplayTitle,
  jobKeys,
  resubmitEmployerJob,
} from '@/entities/job/job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'

function useJobMutation(mutationFn, success, failure) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (_, publicId) => {
      queryClient.invalidateQueries({ queryKey: ['jobs', 'employer-list'] })
      queryClient.invalidateQueries({ queryKey: jobKeys.employerDetail(publicId) })
      message.success(success())
    },
    onError: (error) => message.error(getApiErrorMessage(error, failure())),
  })
}

function confirmDescription(job, before, after, note) {
  return (
    <>
      {before()}<strong>{jobDisplayTitle(job)}</strong>{after()}
      <br />
      {note()}
    </>
  )
}

/**
 * Thao tác trên một tin (đóng, nhân bản, xóa nháp, gửi lại sau khi sửa theo yêu cầu).
 * Đóng và xóa hỏi xác nhận; render `confirmationModal` một lần ở nơi dùng.
 */
export function useJobActions() {
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const close = useJobMutation(closeEmployerJob, m.employer_job_detail_closed, m.employer_job_detail_close_failed)
  const duplicate = useJobMutation(duplicateEmployerJob, m.employer_job_list_duplicated, m.employer_job_list_duplicate_failed)
  const remove = useJobMutation(deleteEmployerJob, m.employer_job_list_deleted, m.employer_job_list_delete_failed)
  const resubmit = useJobMutation(resubmitEmployerJob, m.employer_job_detail_resubmitted, m.employer_job_detail_resubmit_failed)

  return {
    confirmationModal,
    resubmitting: resubmit.isPending,
    isBusy: (job) => [close, duplicate, remove, resubmit].some((item) => item.isPending && item.variables === job.public_id),
    duplicate: (job) => duplicate.mutate(job.public_id),
    resubmit: (job) => resubmit.mutate(job.public_id),
    requestClose: (job) => requestConfirmation({
      title: m.employer_job_detail_stop_hiring(),
      description: confirmDescription(job, m.employer_job_detail_stop_hiring_before, m.employer_job_detail_stop_hiring_after, m.employer_job_detail_stop_hiring_note),
      confirmText: m.employer_job_detail_stop_hiring(),
      cancelText: m.employer_job_detail_close(),
      danger: true,
      onConfirm: () => close.mutateAsync(job.public_id),
    }),
    requestDelete: (job) => requestConfirmation({
      title: m.employer_job_list_delete_draft(),
      description: confirmDescription(job, m.employer_job_list_delete_draft_before, m.employer_job_list_delete_draft_after, m.employer_job_list_delete_draft_note),
      confirmText: m.employer_job_list_delete_draft(),
      cancelText: m.employer_job_detail_close(),
      danger: true,
      onConfirm: () => remove.mutateAsync(job.public_id),
    }),
  }
}
