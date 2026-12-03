import { useMutation } from '@tanstack/react-query'
import { ClockIcon, HourglassIcon } from 'lucide-react'
import { cancelMyCompanyJoinRequest } from '@/entities/account/employer-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import { Alert, Badge, Button, LinkButton } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

/** Yêu cầu tham gia đang chờ người duyệt (quản lý công ty hoặc quản trị viên); hủy để chọn công ty khác. */
export default function PendingCompanyJoin({ joinRequest, onChanged }) {
  const cancel = useMutation({
    mutationFn: cancelMyCompanyJoinRequest,
    onSuccess: async () => {
      toast.success(m.employer_company_join_cancelled())
      await onChanged()
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_company_join_cancel_failed())),
  })
  return (
    <Panel>
      <div className="mx-auto flex max-w-lg flex-col items-center gap-3 py-6 text-center sm:py-8">
        <span className="flex size-14 items-center justify-center rounded-full bg-warning-soft text-2xl text-warning" aria-hidden>
          <HourglassIcon />
        </span>
        <Badge tone="warning" icon={<ClockIcon aria-hidden />}>
          {m.employer_company_join_requests_sent({ time: formatDateTime(joinRequest.created_at) })}
        </Badge>
        <h2 className="text-lg font-semibold text-fg sm:text-xl">
          {m.employer_company_join_pending_title({ company: joinRequest.company_name })}
        </h2>
        <p className="text-sm text-fg-muted">
          {m.employer_company_join_pending_subtitle({
            decider: joinRequest.awaiting_admin ? m.employer_company_join_decider_admin() : m.employer_company_join_decider_owner(),
          })}
        </p>
        <div className="mt-1 flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
          <Button loading={cancel.isPending} onClick={() => cancel.mutate()}>{m.employer_company_join_cancel()}</Button>
          <LinkButton variant="primary" to={EMPLOYER_VERIFY_URL}>{m.employer_company_join_back_to_verify()}</LinkButton>
        </div>
      </div>
      <Alert tone="info">{m.employer_company_join_parallel_hint()}</Alert>
    </Panel>
  )
}
