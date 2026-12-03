import { ACCOUNT_ROLE_LABELS, ACCOUNT_STATUS_LABELS } from '@/entities/account/admin-account'
import { Badge } from '@/shared/ui/core'

const STATUS_TONES = { active: 'success', pending: 'info', inactive: 'warning', banned: 'danger' }
const ROLE_TONES = { admin: 'brand', candidate: 'info' }

export function AccountStatusBadge({ status }) {
  return <Badge tone={STATUS_TONES[status]}>{ACCOUNT_STATUS_LABELS[status] || status}</Badge>
}

export function AccountRoleBadge({ role }) {
  return <Badge tone={ROLE_TONES[role]}>{ACCOUNT_ROLE_LABELS[role] || role}</Badge>
}
