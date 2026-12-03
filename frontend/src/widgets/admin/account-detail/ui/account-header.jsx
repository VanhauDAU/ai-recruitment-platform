import { MailIcon, PhoneIcon, ShieldCheckIcon } from 'lucide-react'
import { ACCOUNT_ROLE_LABELS, ACCOUNT_STATUS_LABELS, adminTierLabel } from '@/entities/account/admin-account'
import { recruiterVerificationMeta } from '@/entities/company/admin-company'
import { Badge } from '@/shared/ui/core'
import { ROLE_TONES, STATUS_TONES } from '../model/presentation'

/** Nhãn cạnh tên ở đầu trang chi tiết: vai trò, cấp quản trị, trạng thái, xác minh. */
export function AccountBadges({ account }) {
  const verification = account.context?.verification
  return (
    <span className="flex flex-wrap gap-1.5">
      <Badge tone={ROLE_TONES[account.role]}>{ACCOUNT_ROLE_LABELS[account.role] || account.role}</Badge>
      {account.role === 'admin' && (
        <Badge tone={account.admin_access?.is_superuser ? 'warning' : 'neutral'}>{adminTierLabel(account.admin_access)}</Badge>
      )}
      <Badge tone={STATUS_TONES[account.status]}>{ACCOUNT_STATUS_LABELS[account.status] || account.status}</Badge>
      {account.email_verified && <Badge tone="success">Email đã xác minh</Badge>}
      {verification && (
        <Badge tone={recruiterVerificationMeta(verification.status).tone} icon={<ShieldCheckIcon aria-hidden />}>
          {verification.status_label}
        </Badge>
      )}
    </span>
  )
}

/** Dòng liên hệ dưới tên. */
export function AccountContact({ account }) {
  return (
    <>
      <span className="inline-flex min-w-0 items-center gap-1.5 [overflow-wrap:anywhere]"><MailIcon aria-hidden className="size-3.5 shrink-0" />{account.email}</span>
      {account.phone && <span className="inline-flex items-center gap-1.5"><PhoneIcon aria-hidden className="size-3.5 shrink-0" />{account.phone}</span>}
    </>
  )
}
