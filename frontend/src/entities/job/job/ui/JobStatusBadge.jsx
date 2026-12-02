import { Badge, Tooltip } from '@/shared/ui/core'
import { employerJobStatus } from '../lib/employer-job-status'

/** Trạng thái tin phía NTD; rê chuột xem lý do tin đang bị ẩn (nếu có). */
export default function JobStatusBadge({ job, className }) {
  const status = employerJobStatus(job)
  const reasons = (job?.visibility_issues || []).map((issue) => issue.label).join(' ')
  const badge = <Badge tone={status.tone} className={className} tabIndex={reasons ? 0 : undefined}>{status.label}</Badge>
  return reasons ? <Tooltip content={reasons}>{badge}</Tooltip> : badge
}
