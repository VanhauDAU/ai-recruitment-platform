import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { UserCog } from 'lucide-react'
import { useLocation } from 'react-router'
import { adminAccountKeys, getAdminAccounts } from '@/entities/account/admin-account'
import { ResetAdminMfaButton } from '@/features/admin/account/manage-admin-mfa'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { Badge, EmptyState, Pagination, QueryState, TextLink } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Toolbar } from '@/shared/ui/layout'
import InvitationActions from './InvitationActions'
import InviteAdminDialog from './InviteAdminDialog'

const PAGE_SIZE = 20
const ADMIN_LIST_PARAMS = { role: 'admin', scope: 'users' }

/** Trạng thái hiển thị: lời mời đang chờ/hết hạn quan trọng hơn trạng thái tài khoản. */
function statusOf(account) {
  const invitation = account.invitation?.status
  if (account.status === 'pending' && invitation === 'pending') return ['invited', 'info', m.admin_access_status_invited()]
  if (account.status === 'pending' && invitation === 'expired') return ['expired', 'warning', m.admin_access_status_expired()]
  if (account.status === 'active') return ['active', 'success', m.admin_access_status_active()]
  return ['locked', 'neutral', m.admin_access_status_locked()]
}

const EXPORT_COLUMNS = [
  { key: 'full_name', label: m.admin_access_invite_name() },
  { key: 'email', label: m.admin_access_invite_email() },
  { label: m.admin_access_col_level(), value: (account) => (account.admin_access?.is_superuser ? m.admin_access_level_superuser() : m.admin_access_level_admin()) },
  { label: m.admin_access_col_status(), value: (account) => statusOf(account)[2] },
  { label: m.admin_access_col_mfa(), value: (account) => (account.status === 'active' ? (account.admin_access?.mfa_enabled ? m.admin_access_mfa_on() : m.admin_access_mfa_off()) : '') },
  { key: 'last_activity_at', label: m.admin_security_col_last_seen() },
]

/** Quản trị viên và người đang được mời trong một danh sách; mời, gửi lại, thu hồi, đặt lại TOTP. */
export default function AdminsTab({ page, onPage, openInvite = false }) {
  const location = useLocation()
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminAccountKeys.lists })
  const query = useQuery({
    queryKey: adminAccountKeys.list({ ...ADMIN_LIST_PARAMS, page }),
    queryFn: ({ signal }) => getAdminAccounts({ ...ADMIN_LIST_PARAMS, page }, { signal }),
    placeholderData: keepPreviousData,
  })
  const accounts = query.data?.results || []
  // Trang chi tiết tài khoản quay lại đúng chỗ này.
  const origin = { origin: { pathname: location.pathname, search: location.search, label: m.admin_access_back_label() } }

  const columns = [
    {
      key: 'email',
      title: m.admin_access_col_admin(),
      card: 'title',
      minWidth: 200,
      render: (account) => (
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <TextLink quiet className="font-medium" to={adminPath(`/tai-khoan/${account.public_id}`)} state={origin}>
              {account.full_name || account.email}
            </TextLink>
            {account.admin_access?.is_superuser
              ? <Badge tone="brand">{m.admin_access_level_superuser()}</Badge>
              : <Badge>{m.admin_access_level_admin()}</Badge>}
          </div>
          <div className="text-xs text-fg-muted">{account.email}</div>
          {account.last_activity_at && (
            <div className="text-xs text-fg-muted">{m.admin_access_last_active({ time: formatDateTime(account.last_activity_at) })}</div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      title: m.admin_access_col_status(),
      render: (account) => {
        const [kind, tone, label] = statusOf(account)
        return (
          <div>
            <Badge tone={tone}>{label}</Badge>
            {(kind === 'invited' || kind === 'expired') && account.invitation && (
              <div className="text-xs text-fg-muted">
                {m.admin_access_invite_expires({ date: formatDate(account.invitation.expires_at) })}
              </div>
            )}
          </div>
        )
      },
    },
    {
      key: 'mfa',
      title: m.admin_access_col_mfa(),
      render: (account) => account.status === 'active' && (account.admin_access?.mfa_enabled
        ? <Badge tone="success">{m.admin_access_mfa_on()}</Badge>
        : <Badge tone="warning">{m.admin_access_mfa_off()}</Badge>),
    },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (account) => {
        const [kind] = statusOf(account)
        return (
          <div className="flex justify-end gap-1 whitespace-nowrap">
            {(kind === 'invited' || kind === 'expired') && account.invitation
              ? <InvitationActions account={account} onChanged={refresh} />
              : account.admin_access?.mfa_enabled && <ResetAdminMfaButton account={account} invalidateKey={adminAccountKeys.lists} />}
          </div>
        )
      },
    },
  ]
  return (
    <>
      <Toolbar
        end={(
          <>
            <DataActions
              rows={accounts}
              columns={EXPORT_COLUMNS}
              filename={`quan-tri-vien-trang-${page}`}
              exportLabel={m.admin_access_export({ count: accounts.length, page })}
              onRefresh={() => query.refetch()}
              refreshing={query.isFetching}
            />
            <InviteAdminDialog defaultOpen={openInvite} onInvited={refresh} />
          </>
        )}
      />
      <QueryState query={query} errorTitle={m.admin_access_load_error()} empty={<EmptyState icon={<UserCog />} title={m.admin_access_load_error()} />}>
        {(data) => <DataTable columns={columns} rows={data.results} caption={m.admin_access_tab_admins()} />}
      </QueryState>
      {query.data?.count > PAGE_SIZE && (
        <div className="border-t border-line px-4 py-3">
          <Pagination page={page} pageSize={PAGE_SIZE} total={query.data.count} onChange={onPage} />
        </div>
      )}
    </>
  )
}
