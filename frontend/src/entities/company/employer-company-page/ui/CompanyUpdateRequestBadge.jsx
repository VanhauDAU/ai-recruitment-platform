import { Badge } from '@/shared/ui/core'
import { COMPANY_UPDATE_REQUEST_STATUS } from '../model/update-request-status'

/** Nhãn trạng thái của một yêu cầu cập nhật công ty; trạng thái lạ hiện nguyên mã. */
export default function CompanyUpdateRequestBadge({ status, className }) {
  const meta = COMPANY_UPDATE_REQUEST_STATUS[status]
  if (!status) return null
  return <Badge tone={meta?.tone ?? 'neutral'} className={className}>{meta?.label ?? status}</Badge>
}
