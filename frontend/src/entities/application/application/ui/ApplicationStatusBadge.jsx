import { Badge, StatusDot } from '@/shared/ui/core'
import { APPLICATION_STATUS_TONES, RECRUITER_APPLICATION_STATUS_LABELS } from '../lib/application-status'

/**
 * Trạng thái hồ sơ phía NTD. `variant="dot"` (chấm + chữ) cho bảng/danh sách dài,
 * mặc định là Badge cho đầu trang và thẻ.
 */
export default function ApplicationStatusBadge({ status, label, variant = 'badge', className }) {
  const tone = APPLICATION_STATUS_TONES[status] || 'neutral'
  const text = label || RECRUITER_APPLICATION_STATUS_LABELS[status] || status
  if (variant === 'dot') return <StatusDot tone={tone} className={className}>{text}</StatusDot>
  return <Badge tone={tone} className={className}>{text}</Badge>
}
