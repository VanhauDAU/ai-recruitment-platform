import { ACCOUNT_ROLE_LABELS, ACCOUNT_STATUS_LABELS } from '@/entities/account/admin-account'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { Badge, DescriptionList } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { ROLE_TONES, STATUS_TONES } from '../model/presentation'

/** "Tổng quan" của quản trị viên: thông tin tài khoản và phiên (ứng viên và NTD có tổng quan riêng). */
export default function AccountOverview({ account }) {
  const info = [
    { key: 'name', label: 'Họ và tên', value: account.full_name || 'Chưa cập nhật' },
    { key: 'email', label: 'Email', value: account.email },
    { key: 'phone', label: 'Số điện thoại', value: account.phone || 'Chưa cập nhật' },
    { key: 'role', label: 'Vai trò', value: <Badge tone={ROLE_TONES[account.role]}>{ACCOUNT_ROLE_LABELS[account.role] || account.role}</Badge> },
    { key: 'status', label: 'Trạng thái', value: <Badge tone={STATUS_TONES[account.status]}>{ACCOUNT_STATUS_LABELS[account.status] || account.status}</Badge> },
    { key: 'email_verified', label: 'Xác minh email', value: account.email_verified ? 'Đã xác minh' : 'Chưa xác minh' },
    { key: 'joined', label: 'Ngày tạo', value: formatDateTime(account.date_joined) },
    { key: 'public_id', label: 'Mã tài khoản', value: <CodeBadge code={account.public_id} /> },
  ]
  const counts = [
    { key: 'last_login', label: 'Đăng nhập gần nhất', value: formatDateTime(account.last_login) },
    { key: 'sessions', label: 'Phiên hoạt động', value: formatNumber(account.active_session_count, { fallback: '0' }) },
  ]

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1.1fr_0.9fr]">
      <Panel title="Thông tin tài khoản">
        <DescriptionList layout="inline" items={info} />
      </Panel>
      <Panel title="Hoạt động và dữ liệu liên quan">
        <DescriptionList columns={2} items={counts} />
      </Panel>
    </div>
  )
}
