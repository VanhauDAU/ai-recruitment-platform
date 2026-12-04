import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2Icon } from 'lucide-react'
import { applicationKeys, deleteRecruiterApplications } from '@/entities/application/application'
import { jobKeys } from '@/entities/job/job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import ConfirmAction from '@/shared/ui/confirm-action/ConfirmAction'
import { Button } from '@/shared/ui/core'

export default function DeleteApplicationsButton({
  publicIds, filters, title, label, onDeleted, disabled, ...buttonProps
}) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteRecruiterApplications(
      publicIds ? { public_ids: publicIds } : { all_closed: true },
      publicIds ? undefined : filters,
    ),
    onSuccess: ({ deleted, skipped }) => {
      if (deleted) toast.success(m.employer_workspace_app_delete_done({ count: deleted }))
      else toast.info(m.employer_workspace_app_delete_none())
      if (deleted && skipped) toast.info(m.employer_workspace_app_delete_skipped({ count: skipped }))
      if (deleted) onDeleted?.()
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterLists() })
      queryClient.invalidateQueries({ queryKey: applicationKeys.talentPool().slice(0, 2) })
      queryClient.invalidateQueries({ queryKey: jobKeys.all })
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_workspace_app_delete_error())),
  })

  return (
    <ConfirmAction
      danger
      title={title}
      description={m.employer_workspace_app_delete_description()}
      confirmText={m.employer_workspace_app_delete_confirm()}
      cancelText={m.employer_workspace_app_delete_cancel()}
      disabled={disabled}
      onConfirm={() => mutation.mutateAsync()}
      onConfirmError={() => {}}
    >
      <Button size="sm" danger icon={<Trash2Icon aria-hidden />} disabled={disabled} loading={mutation.isPending} {...buttonProps}>
        {label}
      </Button>
    </ConfirmAction>
  )
}
