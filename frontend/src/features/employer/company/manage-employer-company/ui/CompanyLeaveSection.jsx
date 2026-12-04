import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LogOutIcon } from 'lucide-react'
import { useState } from 'react'
import {
  cancelMyCompanyLeaveRequest,
  employerProfileKeys,
  getMyCompanyLeaveRequest,
  requestCompanyLeave,
} from '@/entities/account/employer-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import ConfirmAction from '@/shared/ui/confirm-action/ConfirmAction'
import { Button, Dialog, Field, Textarea } from '@/shared/ui/core'

export default function CompanyLeaveSection({ companyName, onLeft }) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const query = useQuery({
    queryKey: employerProfileKeys.myCompanyLeaveRequest,
    queryFn: getMyCompanyLeaveRequest,
  })

  const submitMutation = useMutation({
    mutationFn: () => requestCompanyLeave(reason.trim()),
    onSuccess: async (result) => {
      setOpen(false)
      setReason('')
      if (result?.completed) {
        toast.success(m.employer_company_leave_completed_now())
        await queryClient.invalidateQueries({ queryKey: employerProfileKeys.all })
        await onLeft?.()
        return
      }
      toast.success(m.employer_company_leave_sent())
      await queryClient.invalidateQueries({ queryKey: employerProfileKeys.myCompanyLeaveRequest })
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_company_members_action_failed())),
  })

  const cancelMutation = useMutation({
    mutationFn: cancelMyCompanyLeaveRequest,
    onSuccess: async () => {
      toast.success(m.employer_company_leave_cancelled())
      await queryClient.invalidateQueries({ queryKey: employerProfileKeys.myCompanyLeaveRequest })
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_company_members_action_failed())),
  })

  const pending = query.data?.status === 'pending' ? query.data : null

  return (
    <>
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-subtle px-4 py-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 text-sm">
          <h2 className="m-0 text-sm font-semibold text-fg">
            {pending ? m.employer_company_leave_pending_title() : m.employer_company_leave_title()}
          </h2>
          <p className="m-0 text-xs text-fg-muted">
            {pending
              ? m.employer_company_leave_pending_desc({
                  sent: formatDateTime(pending.created_at),
                  autoAt: formatDateTime(pending.auto_approve_at),
                })
              : m.employer_company_leave_hint()}
          </p>
        </div>
        {pending ? (
          <ConfirmAction
            title={m.employer_company_leave_cancel_title()}
            description={m.employer_company_leave_cancel_desc()}
            confirmText={m.employer_company_leave_cancel()}
            cancelText={m.employer_company_close()}
            onConfirm={() => cancelMutation.mutateAsync()}
          >
            <Button size="sm" loading={cancelMutation.isPending}>{m.employer_company_leave_cancel()}</Button>
          </ConfirmAction>
        ) : (
          <Button
            size="sm"
            danger
            icon={<LogOutIcon aria-hidden />}
            onClick={() => setOpen(true)}
          >
            {m.employer_company_leave_action()}
          </Button>
        )}
      </section>

      <Dialog
        open={open}
        onClose={() => {
          if (submitMutation.isPending) return
          setOpen(false)
          setReason('')
        }}
        dismissible={!submitMutation.isPending}
        title={m.employer_company_leave_dialog_title({ company: companyName })}
        description={m.employer_company_leave_dialog_desc()}
        footer={(
          <>
            <Button disabled={submitMutation.isPending} onClick={() => setOpen(false)}>
              {m.employer_company_close()}
            </Button>
            <Button
              variant="primary"
              danger
              loading={submitMutation.isPending}
              onClick={() => submitMutation.mutate()}
            >
              {m.employer_company_leave_submit()}
            </Button>
          </>
        )}
      >
        <Field label={m.employer_company_leave_reason()} optional>
          <Textarea
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={m.employer_company_leave_reason_placeholder()}
          />
        </Field>
      </Dialog>
    </>
  )
}
