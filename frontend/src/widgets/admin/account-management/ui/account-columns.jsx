import { ACCOUNT_ROLE_LABELS, ACCOUNT_STATUS_LABELS, accountSubtitle, formatAdminDate } from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { AccountStatusBadge } from './AccountBadges'
import { Caption, CompanyCell, DateCell, Identity, NextActionCell, RowActions, VerificationCell } from './AccountCells'

const lastActivity = (row) => (row.last_activity_at
  ? m.admin_account_list_active_at({ date: formatAdminDate(row.last_activity_at) })
  : m.admin_account_list_never_active())

// Excel chỉ gồm định danh, vai trò, trạng thái và mốc thời gian; không có trường bí mật nào.
const ACCOUNT_EXPORT_HEAD = [
  { key: 'full_name', label: m.admin_privacy_csv_name() },
  { key: 'email', label: m.admin_privacy_csv_email() },
  { label: m.admin_privacy_csv_role(), value: (row) => ACCOUNT_ROLE_LABELS[row.role] || row.role },
]
const ACCOUNT_EXPORT_TAIL = [
  { label: m.admin_account_list_col_status(), value: (row) => ACCOUNT_STATUS_LABELS[row.status] || row.status },
  { key: 'email_verified', label: m.admin_privacy_detail_email_verified() },
  { key: 'last_activity_at', label: m.admin_account_list_col_activity() },
  { key: 'date_joined', label: m.admin_account_list_col_joined() },
]
export const USER_EXPORT_COLUMNS = [
  ...ACCOUNT_EXPORT_HEAD,
  { label: m.admin_account_list_col_career(), value: accountSubtitle },
  ...ACCOUNT_EXPORT_TAIL,
]
export const RECRUITER_EXPORT_COLUMNS = [
  ...ACCOUNT_EXPORT_HEAD,
  { label: m.admin_recruiter_list_col_company(), value: (row) => row.context?.company?.name },
  { label: m.admin_recruiter_list_col_verification(), value: (row) => row.context?.verification?.status_label || m.admin_recruiter_not_submitted() },
  ...ACCOUNT_EXPORT_TAIL,
]

const actionsColumn = (actions) => ({
  key: 'actions',
  title: <span className="sr-only">{m.admin_account_list_col_actions()}</span>,
  label: m.admin_account_list_col_actions(),
  align: 'right',
  card: 'plain',
  width: 52,
  render: (row) => <RowActions row={row} {...actions} />,
})

/**
 * Cột bảng ứng viên; mọi cột dữ liệu sắp xếp phía server. Tên là link tới trang chi tiết
 * (`actions.detailHref`), mang `originState` để nút quay lại về đúng danh sách đang lọc.
 */
export function userColumns(actions, originState) {
  return [
    {
      key: 'account',
      title: m.admin_account_list_col_account(),
      sortField: 'full_name',
      card: 'title',
      render: (row) => <Identity row={row} meta={row.public_id} to={actions.detailHref(row)} state={originState} />,
    },
    {
      key: 'career',
      title: m.admin_account_list_col_career(),
      render: (row) => {
        const subtitle = accountSubtitle(row)
        return <div className="line-clamp-2 max-w-56 text-sm" title={subtitle}>{subtitle}</div>
      },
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
      hideBelow: 'md',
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
      render: (row) => {
        const meta = [row.context?.position_title, row.context?.company_role_label].filter(Boolean).join(' · ')
        return <Identity row={row} meta={meta} to={actions.detailHref(row)} state={originState} />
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
      hideBelow: 'md',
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
      hideBelow: 'md',
      render: (row) => (
        <div className="grid justify-items-start gap-1">
          <AccountStatusBadge status={row.status} />
          <Caption>{lastActivity(row)}</Caption>
          <Caption>{m.admin_account_list_joined_at({ date: formatAdminDate(row.date_joined) })}</Caption>
        </div>
      ),
    },
    actionsColumn(actions),
  ]
}
