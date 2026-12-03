// Tone của design system cho trạng thái hồ sơ, giấy tờ và yêu cầu cập nhật công ty.
const STATUS_TONE = {
  submitted: 'warning',
  pending: 'warning',
  in_review: 'info',
  changes_requested: 'warning',
  rejected: 'danger',
  approved: 'success',
  revoked: 'danger',
  expired: 'warning',
}

export const statusTone = (status) => STATUS_TONE[status] || 'neutral'
