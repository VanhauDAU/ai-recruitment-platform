import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { UsersIcon } from 'lucide-react'
import {
  employerCompanyPageKeys,
  getEmployerCompanyPageEditors,
  grantEmployerCompanyPageEditor,
  revokeEmployerCompanyPageEditor,
} from '@/entities/company/employer-company-page'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { message } from '@/shared/lib/toast'
import ConfirmAction from '@/shared/ui/confirm-action/ConfirmAction'
import { Avatar, Badge, Button, EmptyState, QueryState, SkeletonText } from '@/shared/ui/core'

function grantedLabel(grant) {
  const day = grant.granted_at ? formatDateTime(grant.granted_at, { fallback: '' }) : ''
  return [m.employer_company_editors_granted(), day && m.employer_company_editors_granted_on({ date: day }), grant.granted_by_name && m.employer_company_editors_granted_by({ name: grant.granted_by_name })]
    .filter(Boolean)
    .join(' ')
}

// `display_name` có thể rỗng: lùi về email đã che.
const memberName = (member) => member.display_name || member.email_masked || m.employer_company_editors_member_fallback()

/** Danh sách thành viên công ty và quyền biên tập trang công ty; chỉ chủ sở hữu đã xác thực dùng được. */
export default function CompanyPageEditors() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: employerCompanyPageKeys.editors,
    queryFn: ({ signal }) => getEmployerCompanyPageEditors({ signal }),
  })
  const replaceMember = (member) => queryClient.setQueryData(
    employerCompanyPageKeys.editors,
    (rows = []) => rows.map((row) => (row.member_id === member.member_id ? member : row)),
  )
  const failed = (error, fallback) => {
    message.error(getApiErrorMessage(error, fallback))
    // Lỗi thường do trạng thái thành viên đã đổi (hết xác thực, đã được cấp).
    query.refetch()
  }
  const grant = useMutation({
    mutationFn: grantEmployerCompanyPageEditor,
    onSuccess: (member) => {
      replaceMember(member)
      message.success(m.employer_company_editors_grant_done({ name: memberName(member) }))
    },
    onError: (error) => failed(error, m.employer_company_editors_grant_failed()),
  })

  async function revoke(member) {
    replaceMember(await revokeEmployerCompanyPageEditor(member.grant.public_id))
    message.success(m.employer_company_editors_revoke_done({ name: memberName(member) }))
  }

  return (
    <QueryState
      query={query}
      skeleton={<SkeletonText lines={5} />}
      errorTitle={m.employer_company_editors_load_error()}
      empty={<EmptyState compact icon={<UsersIcon />} title={m.employer_company_editors_empty()} />}
    >
      {(members) => (
        <div className="grid gap-3">
          <p className="m-0 text-sm text-fg-muted">{m.employer_company_editors_hint()}</p>
          <ul className="m-0 grid list-none divide-y divide-line rounded-xl border border-line bg-surface p-0" aria-label={m.employer_company_members_title()}>
            {members.map((member) => {
              const owner = member.company_role === 'owner'
              const name = memberName(member)
              return (
                <li key={member.member_id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 sm:px-4">
                  <Avatar name={name} size="md" />
                  <div className="min-w-0 flex-[1_1_12rem]">
                    <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold break-words text-fg">
                      {name}
                      {owner && <Badge tone="brand">{m.employer_company_owner()}</Badge>}
                      {!owner && !member.eligible && <Badge>{m.employer_company_unverified()}</Badge>}
                      {member.grant && (
                        <Badge tone={member.grant.effective ? 'success' : 'warning'}>
                          {member.grant.effective ? m.employer_company_editors_grant_active() : m.employer_company_editors_grant_suspended()}
                        </Badge>
                      )}
                    </p>
                    <p className="m-0 text-xs break-words text-fg-muted">
                      {[member.position_title, member.display_name && member.email_masked].filter(Boolean).join(' · ')}
                    </p>
                    {member.grant && <p className="m-0 text-xs break-words text-fg-muted">{grantedLabel(member.grant)}</p>}
                  </div>
                  {!owner && (member.grant ? (
                    <ConfirmAction
                      danger
                      title={m.employer_company_editors_revoke_title()}
                      description={m.employer_company_editors_revoke_description({ name })}
                      confirmText={m.employer_company_editors_revoke()}
                      onConfirm={() => revoke(member)}
                      onConfirmError={(error) => failed(error, m.employer_company_editors_revoke_failed())}
                    >
                      <Button size="sm" danger aria-label={m.employer_company_editors_revoke_label({ name })}>{m.employer_company_editors_revoke()}</Button>
                    </ConfirmAction>
                  ) : (
                    <Button
                      size="sm"
                      disabled={!member.eligible}
                      loading={grant.isPending && grant.variables === member.member_id}
                      aria-label={m.employer_company_editors_grant_label({ name })}
                      onClick={() => grant.mutate(member.member_id)}
                    >
                      {m.employer_company_editors_grant()}
                    </Button>
                  ))}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </QueryState>
  )
}
