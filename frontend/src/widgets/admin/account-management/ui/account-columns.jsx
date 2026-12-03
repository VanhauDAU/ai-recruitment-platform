import { accountSubtitle, formatAdminDate } from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { AccountRoleBadge, AccountStatusBadge } from './AccountBadges'
import { Caption, CompanyCell, DateCell, Identity, NextActionCell, RowActions, VerificationCell } from './AccountCells'

const lastActivity = (row) => (row.last_activity_at
  ? m.admin_account_list_active_at({ date: formatAdminDate(row.last_activity_at) })
  : m.admin_account_list_never_active())

const actionsColumn = (actions) => ({
  key: 'actions',
  title: m.admin_account_list_col_actions(),
  align: 'right',
  card: 'plain',
  render: (row) => <RowActions row={row} {...actions} />,
})

/** Cột bảng ứng viên; mọi cột dữ liệu sắp xếp phía server. */
export function userColumns(actions) {
  return [
    {
      key: 'account',
      title: m.admin_account_list_col_account(),
      sortField: 'full_name',
      card: 'title',
      minWidth: 240,
      render: (row) => <Identity row={row} meta={row.public_id} onQuickView={actions.onQuickView} />,
    },
    {
      key: 'role',
      title: m.admin_account_list_col_role(),
      sortField: 'role',
      render: (row) => (
        <div className="grid min-w-0 justify-items-start gap-1">
          <AccountRoleBadge role={row.role} />
          <Caption>{accountSubtitle(row)}</Caption>
        </div>
      ),
    },
    {
      key: 'status',
      title: m.admin_account_list_col_status(),
      sortField: 'status',
      render: (row) => (
        <div className="grid justify-items-start gap-1">
          <AccountStatusBadge status={row.status} />
          <Caption className={row.email_verified ? 'text-fg-muted' : 'text-warning'}>
            {row.email_verified ? m.admin_account_list_email_verified() : m.admin_account_list_email_unverified()}
          </Caption>
        </div>
      ),
    },
    {
      key: 'activity',
      title: m.admin_account_list_col_activity(),
      sortField: 'last_session_seen_at',
      render: (row) => <DateCell value={row.last_activity_at} empty={m.admin_account_list_never_active()} />,
    },
    {
      key: 'joined',
      title: m.admin_account_list_col_joined(),
      sortField: 'date_joined',
      render: (row) => <DateCell value={row.date_joined} empty={formatAdminDate(null)} />,
    },
    actionsColumn(actions),
  ]
}

/** Cột bảng nhà tuyển dụng: việc cần làm và xác thực đứng trước để xử lý ngay. */
export function recruiterColumns(actions, originState) {
  return [
    {
      key: 'recruiter',
      title: m.admin_recruiter_list_col_recruiter(),
      sortField: 'full_name',
      card: 'title',
      minWidth: 240,
      render: (row) => {
        const meta = [
          row.context?.position_title,
          row.context?.company_role_label,
          m.admin_account_list_joined_at({ date: formatAdminDate(row.date_joined) }),
        ].filter(Boolean).join(' · ')
        return <Identity row={row} meta={meta} onQuickView={actions.onQuickView} />
      },
    },
    {
      key: 'next',
      title: m.admin_recruiter_list_col_next(),
      sortField: 'next_action',
      render: (row) => <NextActionCell row={row} originState={originState} />,
    },
    {
      key: 'verification',
      title: m.admin_recruiter_list_col_verification(),
      sortField: 'recruiter_profile__verification_case__status',
      render: (row) => <VerificationCell verification={row.context?.verification} />,
    },
    {
      key: 'company',
      title: m.admin_recruiter_list_col_company(),
      sortField: 'recruiter_profile__company__company_name',
      render: (row) => <CompanyCell company={row.context?.company} />,
    },
    {
      key: 'status',
      title: m.admin_recruiter_list_col_account(),
      sortField: 'status',
      render: (row) => (
        <div className="grid justify-items-start gap-1">
          <AccountStatusBadge status={row.status} />
          <Caption>{lastActivity(row)}</Caption>
        </div>
      ),
    },
    actionsColumn(actions),
  ]
}
