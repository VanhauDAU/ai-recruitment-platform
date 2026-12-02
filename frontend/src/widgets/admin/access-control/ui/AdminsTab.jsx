import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { UserCog } from 'lucide-react'
import { getAdminAccounts } from '@/entities/account/admin-account'
import { ResetAdminMfaButton } from '@/features/admin/account/manage-admin-mfa'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, EmptyState, LinkButton, Pagination, QueryState } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'

const PAGE_SIZE = 20
const keyFor = (page) => ['access-control', 'admins', page]

/** Quản trị viên với cấp và trạng thái TOTP; lời mời/khóa vẫn ở trang quản lý tài khoản. */
export default function AdminsTab({ page, onPage }) {
  const query = useQuery({
    queryKey: keyFor(page),
    queryFn: ({ signal }) => getAdminAccounts({ role: 'admin', scope: 'users', page }, { signal }),
    placeholderData: keepPreviousData,
  })
  const columns = [
    {
      key: 'email',
      title: m.admin_access_col_admin(),
      card: 'title',
      minWidth: 220,
      render: (account) => (
        <div>
          <div className="font-medium">{account.full_name || account.email}</div>
          <div className="text-xs text-fg-muted">{account.email}</div>
        </div>
      ),
    },
    {
      key: 'level',
      title: m.admin_access_col_level(),
      render: (account) => (account.admin_access?.is_superuser
        ? <Badge tone="brand">{m.admin_access_level_superuser()}</Badge>
        : <Badge>{m.admin_access_level_admin()}</Badge>),
    },
    {
      key: 'mfa',
      title: m.admin_access_col_mfa(),
      render: (account) => (account.admin_access?.mfa_enabled
        ? <Badge tone="success">{m.admin_access_mfa_on()}</Badge>
        : <Badge tone="warning">{m.admin_access_mfa_off()}</Badge>),
    },
    { key: 'activity', title: m.admin_access_col_activity(), render: (account) => formatDateTime(account.last_activity_at) },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (account) => (
        <div className="flex flex-wrap justify-end gap-1">
          {account.admin_access?.mfa_enabled && <ResetAdminMfaButton account={account} invalidateKey={['access-control', 'admins']} />}
          <LinkButton size="sm" variant="ghost" to={adminPath(`/tai-khoan/${account.public_id}`)}>{m.admin_access_open_account()}</LinkButton>
        </div>
      ),
    },
  ]
  return (
    <>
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
