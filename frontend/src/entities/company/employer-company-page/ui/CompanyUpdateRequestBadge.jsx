import { Badge } from '@/shared/ui/core'
import { COMPANY_UPDATE_REQUEST_STATUS } from '../model/update-request-status'

export default function CompanyUpdateRequestBadge({ status, className }) {
  const meta = COMPANY_UPDATE_REQUEST_STATUS[status]
  if (!status) return null
  return <Badge tone={meta?.tone ?? 'neutral'} className={className}>{meta?.label ?? status}</Badge>
}
