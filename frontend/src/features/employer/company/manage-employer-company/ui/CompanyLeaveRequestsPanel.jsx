import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckIcon, LogOutIcon } from 'lucide-react'
import { useState } from 'react'
import {
  approveCompanyLeaveRequest,
  employerProfileKeys,
  getCompanyLeaveRequests,
} from '@/entities/account/employer-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import { Avatar, Button, CountBadge } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { ApproveLeaveDialog } from './CompanyMemberDialogs'

const ROW = 'flex flex-col gap-3 border-t border-line px-4 py-3 first:border-t-0 sm:flex-row sm:items-center sm:px-5'

export default function CompanyLeaveRequestsPanel({ members = [], onDecided }) {
  const queryClient = useQueryClient()
  const [approving, setApproving] = useState(null)
  const query = useQuery({
    queryKey: employerProfileKeys.companyLeaveRequests,
    queryFn: getCompanyLeaveRequests,
  })
  const approve = useMutation({
    mutationFn: ({ request, options }) => approveCompanyLeaveRequest(request.public_id, options),
    onSuccess: async (_saved, { request }) => {
      toast.success(m.employer_company_leave_approved({ name: request.requester_name }))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: employerProfileKeys.companyLeaveRequests }),
        onDecided?.(),
      ])
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_company_members_action_failed())),
  })

  const requests = Array.isArray(query.data) ? query.data : []
  if (!requests.length) return null

  return (
    <>
      <Panel
        flush
        title={(
          <span className="inline-flex items-center gap-2">
            <LogOutIcon aria-hidden className="size-4" />
            {m.employer_company_leave_requests_title()}
            <CountBadge count={requests.length} />
          </span>
        )}
        description={m.employer_company_leave_requests_hint()}
      >
        <ul className="m-0 list-none p-0">
          {requests.map((item) => (
            <li key={item.public_id} className={ROW}>
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={item.requester_name} size="lg" />
                <div className="grid min-w-0 text-sm">
                  <strong className="truncate font-semibold text-fg">{item.requester_name}</strong>
                  <span className="truncate text-fg-muted">
                    {[
                      item.requester_position,
                      item.requester_email,
                      item.job_count > 0 && m.employer_company_handover_jobs({ count: item.job_count, active: item.active_job_count }),
                    ].filter(Boolean).join(' · ')}
                  </span>
                  {item.reason && <span className="truncate text-xs text-fg-muted">“{item.reason}”</span>}
                  <span className="text-xs text-fg-subtle">
                    {m.employer_company_join_requests_sent({ time: formatDateTime(item.created_at) })}
                    {' · '}
                    {m.employer_company_leave_auto_at({ time: formatDateTime(item.auto_approve_at) })}
                  </span>
                </div>
              </div>
              <Button
                size="sm"
                variant="primary"
                icon={<CheckIcon aria-hidden />}
                onClick={() => setApproving(item)}
              >
                {m.employer_company_leave_approve()}
              </Button>
            </li>
          ))}
        </ul>
      </Panel>

      <ApproveLeaveDialog
        request={approving}
        members={members}
        busy={approve.isPending}
        onConfirm={(request, options) => approve.mutateAsync({ request, options })}
        onClose={() => setApproving(null)}
      />
    </>
  )
}
