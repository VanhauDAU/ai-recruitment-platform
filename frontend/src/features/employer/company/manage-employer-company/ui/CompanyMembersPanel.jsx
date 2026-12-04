import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HistoryIcon, UsersIcon } from 'lucide-react'
import { useState } from 'react'
import {
  employerProfileKeys,
  getCompanyMembers,
  getFormerCompanyMembers,
  handOverCompanyResources,
  removeCompanyMember,
  transferCompanyOwnership,
} from '@/entities/account/employer-profile'
import { employerCompanyPageKeys } from '@/entities/company/employer-company-page'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Alert, Avatar, Badge, Button, EmptyState, Pagination, Segmented, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import CompanyJoinRequestsPanel from './CompanyJoinRequestsPanel'
import { HandoverDialog, RemoveMemberDialog } from './CompanyMemberDialogs'
import CompanyMemberRow from './CompanyMemberRow'

const PAGE_SIZE = 10
const FILTERS = [
  { value: 'all', label: m.employer_company_members_filter_all() },
  { value: 'verified', label: m.employer_company_verified() },
  { value: 'unverified', label: m.employer_company_unverified() },
]
const titleWith = (Icon, text) => <span className="inline-flex items-center gap-2"><Icon aria-hidden className="size-4" />{text}</span>

/**
 * Tab "Thành viên" của quản lý công ty: duyệt người xin vào, danh sách thành viên (xác thực, hoạt
 * động tuyển dụng, chuyển quyền, giao tin, gỡ) và người đã rời còn đứng tên tin tuyển dụng.
 */
export default function CompanyMembersPanel({ onRefresh }) {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [handoverSource, setHandoverSource] = useState(null)
  const [removing, setRemoving] = useState(null)
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const membersQuery = useQuery({ queryKey: employerProfileKeys.companyMembers, queryFn: ({ signal }) => getCompanyMembers({ signal }), retry: false })
  const formerQuery = useQuery({ queryKey: employerProfileKeys.formerCompanyMembers, queryFn: ({ signal }) => getFormerCompanyMembers({ signal }), retry: false })
  const refreshMembers = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: employerProfileKeys.companyMembers }),
    queryClient.invalidateQueries({ queryKey: employerCompanyPageKeys.editors }),
    queryClient.invalidateQueries({ queryKey: employerProfileKeys.formerCompanyMembers }),
  ])
  const action = useMutation({
    mutationFn: ({ run }) => run(),
    onSuccess: async (_result, { done, refreshProfile }) => {
      toast.success(done)
      await (refreshProfile ? onRefresh?.() : refreshMembers())
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_company_members_action_failed())),
  })

  const members = membersQuery.data || []
  const former = formerQuery.data || []
  const verified = members.filter((member) => member.is_verified).length
  const shown = members.filter((member) => filter === 'all' || (filter === 'verified') === member.is_verified)
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)

  const transfer = (member) => requestConfirmation({
    title: m.employer_company_member_transfer(),
    description: m.employer_company_members_transfer_description({ name: member.display_name }),
    confirmText: m.employer_company_members_transfer_confirm(),
    danger: true,
    onConfirm: () => action.mutateAsync({
      member: member.member_id,
      run: () => transferCompanyOwnership(member.member_id),
      done: m.employer_company_members_transfer_done(),
      refreshProfile: true,
    }),
  })
  const handOver = (source, target) => action.mutateAsync({
    member: source.member_id,
    run: () => handOverCompanyResources(source.member_id, target),
    done: m.employer_company_members_handover_done({ name: source.display_name }),
  })
  const remove = (member, reason, handoverTo) => action.mutateAsync({
    member: member.member_id,
    run: () => removeCompanyMember(member.member_id, reason, handoverTo),
    done: m.employer_company_members_removed({ name: member.display_name }),
  })

  return (
    <div className="grid gap-4">
      <CompanyJoinRequestsPanel onDecided={refreshMembers} />

      <Panel
        flush
        title={titleWith(UsersIcon, m.employer_company_members_title())}
        description={membersQuery.isSuccess ? m.employer_company_members_summary({ count: members.length, verified }) : undefined}
        actions={members.length > 1 && (
          <Segmented
            size="sm"
            aria-label={m.employer_company_members_title()}
            value={filter}
            onChange={(next) => {
              setFilter(next)
              setPage(1)
            }}
            options={FILTERS}
          />
        )}
        footer={shown.length > PAGE_SIZE && <Pagination page={currentPage} pageSize={PAGE_SIZE} total={shown.length} onChange={setPage} />}
      >
        <p className="m-0 border-b border-line px-4 py-3 text-xs text-fg-muted sm:px-5">{m.employer_company_members_hint()}</p>
        {membersQuery.isPending && <div className="p-4"><SkeletonText lines={3} avatar /></div>}
        {membersQuery.isError && (
          <div className="p-4"><Alert tone="warning" title={getApiErrorMessage(membersQuery.error, m.employer_company_members_verify_required())} /></div>
        )}
        {membersQuery.isSuccess && !shown.length && <EmptyState compact title={m.employer_company_members_empty()} />}
        <ul className="m-0 list-none p-0">
          {shown.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map((member) => (
            <CompanyMemberRow
              key={member.member_id}
              member={member}
              busy={action.isPending && action.variables?.member === member.member_id}
              onTransfer={transfer}
              onHandover={setHandoverSource}
              onRemove={setRemoving}
            />
          ))}
        </ul>
      </Panel>

      {former.length > 0 && (
        <Panel flush title={titleWith(HistoryIcon, m.employer_company_former_title())} description={m.employer_company_former_hint()}>
          <ul className="m-0 list-none p-0">
            {former.map((person) => (
              <li key={person.member_id} className="flex flex-col gap-3 border-t border-line px-4 py-3 first:border-t-0 sm:flex-row sm:items-center sm:px-5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar src={person.avatar_url || undefined} name={person.display_name} size="lg" />
                  <div className="grid min-w-0 text-sm">
                    <strong className="truncate font-semibold text-fg">
                      {person.display_name}
                      {/* Còn trong công ty nhưng tài khoản bị khóa: vẫn cần bàn giao. */}
                      {person.still_member && <Badge tone="warning" className="ml-1.5 align-middle">{m.employer_company_former_locked()}</Badge>}
                    </strong>
                    <span className="text-fg-muted">
                      {m.employer_company_former_workload({ jobs: person.job_count, active: person.active_job_count, unanswered: person.unanswered_application_count })}
                      {person.open_campaign_count > 0 && ` · ${m.employer_company_former_campaigns({ count: person.open_campaign_count })}`}
                    </span>
                    {person.left_at && <span className="text-xs text-fg-subtle">{m.employer_company_former_left({ date: formatDateTime(person.left_at) })}</span>}
                  </div>
                </div>
                <Button size="sm" variant="primary" onClick={() => setHandoverSource(person)}>{m.employer_company_former_take_over()}</Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <HandoverDialog
        source={handoverSource}
        members={members}
        busy={action.isPending}
        onConfirm={handOver}
        onClose={() => setHandoverSource(null)}
      />
      <RemoveMemberDialog member={removing} members={members} busy={action.isPending} onConfirm={remove} onClose={() => setRemoving(null)} />
      {confirmationModal}
    </div>
  )
}
