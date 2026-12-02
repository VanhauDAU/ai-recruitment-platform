import { useMutation } from '@tanstack/react-query'
import { ClockIcon } from 'lucide-react'
import { cancelMyCompanyJoinRequest } from '@/entities/account/employer-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { message } from '@/shared/lib/toast'
import { Button, EmptyState, LinkButton } from '@/shared/ui/core'

/** Yêu cầu tham gia đang chờ người duyệt (quản lý công ty hoặc quản trị viên); hủy để chọn công ty khác. */
export default function PendingCompanyJoin({ joinRequest, onChanged }) {
  const cancel = useMutation({
    mutationFn: cancelMyCompanyJoinRequest,
    onSuccess: async () => {
      message.success(m.employer_company_join_cancelled())
      await onChanged()
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_company_join_cancel_failed())),
  })
  return (
    <EmptyState
      icon={<ClockIcon className="text-warning" />}
      title={m.employer_company_join_pending_title({ company: joinRequest.company_name })}
      description={(
        <>
          {m.employer_company_join_pending_subtitle({
            time: formatDateTime(joinRequest.created_at),
            decider: joinRequest.awaiting_admin ? m.employer_company_join_decider_admin() : m.employer_company_join_decider_owner(),
          })}
          <span className="mt-2 block text-xs text-fg-subtle">{m.employer_company_join_parallel_hint()}</span>
        </>
      )}
      action={(
        <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
          <Button loading={cancel.isPending} onClick={() => cancel.mutate()}>{m.employer_company_join_cancel()}</Button>
          <LinkButton variant="primary" to={EMPLOYER_VERIFY_URL}>{m.employer_company_join_back_to_verify()}</LinkButton>
        </div>
      )}
    />
  )
}
