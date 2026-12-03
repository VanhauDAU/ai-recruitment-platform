import { CircleAlertIcon, CircleCheckIcon, InfoIcon } from 'lucide-react'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { Avatar, Badge, DescriptionList } from '@/shared/ui/core'
import {
  ACCOUNT_ROLE_LABELS,
  ACCOUNT_STATUS_LABELS,
  formatAdminDate,
} from '../model/presentation'

const ROLE_TONES = { admin: 'warning', candidate: 'info', employer: 'brand' }
const STATUS_TONES = { active: 'success', banned: 'danger', inactive: 'warning', pending: 'warning' }

function VerificationState({ active, activeLabel, inactiveLabel }) {
  const Icon = active ? CircleCheckIcon : CircleAlertIcon
  return (
    <span className={`inline-flex items-center gap-1.5 ${active ? 'text-success' : 'text-warning'}`}>
      <Icon aria-hidden className="size-4" />
      {active ? activeLabel : inactiveLabel}
    </span>
  )
}

export default function AccountVerificationSummary({ account }) {
  if (!account) return null

  const fullName = account.full_name || 'Chưa cập nhật họ tên'
  const roleLabel = ACCOUNT_ROLE_LABELS[account.role] || account.role || 'Chưa xác định'
  const statusLabel = ACCOUNT_STATUS_LABELS[account.status] || account.status || 'Chưa xác định'

  return (
    <section aria-label="Thông tin tài khoản cần đối chiếu" className="overflow-hidden rounded-lg border border-line">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={account.avatar_url} name={account.full_name || account.email} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-fg">{fullName}</p>
            <p className="truncate text-xs text-fg-muted">Tài khoản cần xác minh trước khi thao tác</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={ROLE_TONES[account.role]}>{roleLabel}</Badge>
          <Badge tone={STATUS_TONES[account.status]}>{statusLabel}</Badge>
        </div>
      </div>

      <DescriptionList
        className="px-4 py-3"
        columns={2}
        items={[
          { key: 'email', label: 'Email hiện tại', value: <span className="break-all">{account.email || 'Chưa cập nhật'}</span> },
          { key: 'phone', label: 'Số điện thoại', value: account.phone || 'Chưa cập nhật / không có quyền xem' },
          { key: 'id', label: 'Mã tài khoản', value: account.public_id ? <CodeBadge code={account.public_id} /> : '—' },
          { key: 'joined', label: 'Ngày tạo', value: formatAdminDate(account.date_joined) },
          { key: 'login', label: 'Đăng nhập gần nhất', value: formatAdminDate(account.last_login, 'Chưa từng đăng nhập') },
          {
            key: 'verified',
            label: 'Xác minh email',
            value: <VerificationState active={account.email_verified} activeLabel="Đã xác minh" inactiveLabel="Chưa xác minh" />,
          },
          { key: 'sessions', label: 'Phiên đang hoạt động', value: account.active_session_count ?? 'Chưa xác định' },
        ]}
      />

      <p className="m-0 flex gap-2 border-t border-line bg-info-soft px-4 py-2.5 text-xs leading-5 text-fg-muted">
        <InfoIcon aria-hidden className="mt-0.5 size-3.5 shrink-0 text-info" />
        <span>
          Yêu cầu người dùng tự cung cấp thông tin trước, rồi đối chiếu ít nhất
          hai mục trên hồ sơ. Không đọc sẵn dữ liệu để người yêu cầu xác nhận theo.
        </span>
      </p>
    </section>
  )
}
