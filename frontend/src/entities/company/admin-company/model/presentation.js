export const RECRUITER_VERIFICATION = {
  none: { label: 'Chưa có hồ sơ', tone: 'neutral' },
  draft: { label: 'Chưa nộp', tone: 'neutral' },
  pending: { label: 'Chờ duyệt', tone: 'warning' },
  in_review: { label: 'Đang xử lý', tone: 'info' },
  changes_requested: { label: 'Cần bổ sung', tone: 'warning' },
  rejected: { label: 'Bị từ chối', tone: 'danger' },
  approved: { label: 'Đã xác thực', tone: 'success' },
}

export function recruiterVerificationMeta(status) {
  return RECRUITER_VERIFICATION[status] || { label: status || 'Không rõ', tone: 'neutral' }
}
