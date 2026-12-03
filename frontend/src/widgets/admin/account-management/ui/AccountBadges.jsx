import { ACCOUNT_STATUS_LABELS } from '@/entities/account/admin-account'
import { Badge } from '@/shared/ui/core'

const STATUS_TONES = { active: 'success', pending: 'info', inactive: 'warning', banned: 'danger' }

export function AccountStatusBadge({ status }) {
  return <Badge tone={STATUS_TONES[status]}>{ACCOUNT_STATUS_LABELS[status] || status}</Badge>
}
