import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckIcon, UserPlusIcon, XIcon } from 'lucide-react'
import { decideCompanyJoinRequest, employerProfileKeys, getCompanyJoinRequests } from '@/entities/account/employer-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { message } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Alert, Avatar, Button, CountBadge, QueryState, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const ROW = 'flex flex-col gap-3 border-t border-line px-4 py-3 first:border-t-0 sm:flex-row sm:items-center sm:px-5'

/**
 * "Duyệt tham gia": nhà tuyển dụng xin vào công ty. Chỉ quản lý đã xác thực mới duyệt; được
 * duyệt không đồng nghĩa tài khoản thành viên mới đã xác thực.
 */
export default function CompanyJoinRequestsPanel({ onDecided }) {
  const queryClient = useQueryClient()
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const query = useQuery({ queryKey: employerProfileKeys.companyJoinRequests, queryFn: getCompanyJoinRequests })
  const decide = useMutation({
    mutationFn: ({ publicId, decision }) => decideCompanyJoinRequest(publicId, decision),
    onSuccess: async (_saved, { decision }) => {
      message.success(decision === 'approve' ? m.employer_company_join_approved() : m.employer_company_join_rejected())
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: employerProfileKeys.companyJoinRequests }),
        onDecided?.(),
      ])
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_company_join_decide_failed())),
  })
  const requests = Array.isArray(query.data) ? query.data : []
  const busy = (item, decision) => decide.isPending && decide.variables?.publicId === item.public_id && decide.variables?.decision === decision
  const reject = (item) => requestConfirmation({
    title: m.employer_company_join_reject_title(),
    description: m.employer_company_join_reject_description({ name: item.requester_name }),
    confirmText: m.employer_company_reject(),
    danger: true,
    onConfirm: () => decide.mutateAsync({ publicId: item.public_id, decision: 'reject' }),
  })

  return (
    <Panel
      flush
      title={(
        <span className="inline-flex items-center gap-2">
          <UserPlusIcon aria-hidden className="size-4" />
          {m.employer_company_join_requests_title()}
          <CountBadge count={requests.length} />
        </span>
      )}
      description={m.employer_company_join_requests_hint()}
    >
      <QueryState
        query={query}
        skeleton={<div className="p-4"><SkeletonText lines={2} avatar /></div>}
        empty={<p className="m-0 px-5 py-4 text-sm text-fg-muted">{m.employer_company_join_requests_empty()}</p>}
      >
        {requests.some((item) => !item.can_decide) && (
          <div className="px-4 pt-4 sm:px-5"><Alert tone="warning" title={m.employer_company_join_requests_verify_first()} /></div>
        )}
        <ul className="m-0 list-none p-0">
          {requests.map((item) => (
            <li key={item.public_id} className={ROW}>
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={item.requester_name} size="lg" />
                <div className="grid min-w-0 text-sm">
                  <strong className="truncate font-semibold text-fg">{item.requester_name}</strong>
                  <span className="truncate text-fg-muted">{[item.requester_position, item.requester_email].filter(Boolean).join(' · ')}</span>
                  <span className="text-xs text-fg-subtle">{m.employer_company_join_requests_sent({ time: formatDateTime(item.created_at) })}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <Button size="sm" danger icon={<XIcon aria-hidden />} disabled={!item.can_decide} loading={busy(item, 'reject')} onClick={() => reject(item)}>
                  {m.employer_company_reject()}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  icon={<CheckIcon aria-hidden />}
                  disabled={!item.can_decide}
                  loading={busy(item, 'approve')}
                  onClick={() => decide.mutate({ publicId: item.public_id, decision: 'approve' })}
                >
                  {m.employer_company_approve()}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </QueryState>
      {confirmationModal}
    </Panel>
  )
}
