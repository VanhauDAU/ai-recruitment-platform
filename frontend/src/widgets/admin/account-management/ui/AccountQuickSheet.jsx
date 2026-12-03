import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon, UserIcon } from 'lucide-react'
import { accountSubtitle, formatAdminDate } from '@/entities/account/admin-account'
import { Avatar, Button, DescriptionList, IconButton, Sheet } from '@/shared/ui/core'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { AccountRoleBadge, AccountStatusBadge } from './AccountBadges'
import RecruiterQuickView from './RecruiterQuickView'

function CandidateQuickView({ account }) {
  return (
    <div className="grid gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar size="xl" src={account.avatar_url || undefined} name={account.full_name} icon={<UserIcon />} />
        <div className="min-w-0">
          <p className="m-0 truncate text-base font-semibold">{account.full_name || 'Chưa cập nhật họ tên'}</p>
          <p className="m-0 truncate text-sm text-fg-muted">{account.email}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <AccountRoleBadge role={account.role} />
            <AccountStatusBadge status={account.status} />
          </div>
        </div>
      </div>
      <DescriptionList
        columns={2}
        emptyValue="—"
        items={[
          { key: 'context', label: 'Ngữ cảnh nghiệp vụ', value: accountSubtitle(account), full: true },
          { key: 'email', label: 'Xác thực', value: account.email_verified ? 'Email đã xác minh' : 'Email chưa xác minh' },
          { key: 'activity', label: 'Hoạt động gần nhất', value: formatAdminDate(account.last_activity_at || account.last_login) },
          { key: 'phone', label: 'Số điện thoại', value: account.phone || 'Chưa cập nhật' },
          { key: 'sessions', label: 'Phiên hoạt động', value: account.active_session_count },
          { key: 'joined', label: 'Ngày tạo', value: formatAdminDate(account.date_joined) },
          { key: 'id', label: 'Mã tài khoản', value: <CodeBadge code={account.public_id} /> },
        ]}
      />
    </div>
  )
}

/** Xem nhanh một tài khoản mà không rời danh sách; NTD có nút chuyển người trước/sau. */
export default function AccountQuickSheet({ account, onClose, onOpenDetail, onStep, originState, recruiterScope = false }) {
  return (
    <Sheet
      open={Boolean(account)}
      onClose={onClose}
      title="Thông tin tài khoản"
      actions={account && (
        <div className="flex items-center gap-1">
          {onStep && (
            <>
              <IconButton size="sm" label="Nhà tuyển dụng trước" onClick={() => onStep(-1)}><ChevronLeftIcon aria-hidden /></IconButton>
              <IconButton size="sm" label="Nhà tuyển dụng tiếp theo" onClick={() => onStep(1)}><ChevronRightIcon aria-hidden /></IconButton>
            </>
          )}
          <Button size="sm" variant="primary" iconRight={<ArrowRightIcon aria-hidden />} onClick={() => onOpenDetail(account)}>
            {recruiterScope ? 'Mở hồ sơ' : 'Chi tiết'}
          </Button>
        </div>
      )}
    >
      {account && (recruiterScope
        ? <RecruiterQuickView account={account} originState={originState} />
        : <CandidateQuickView account={account} />)}
    </Sheet>
  )
}
