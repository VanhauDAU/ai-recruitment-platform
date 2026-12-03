export const EMPLOYER_VERIFICATION_STATUS = {
  draft: { label: 'Chưa nộp', tone: 'neutral' },
  pending: { label: 'Chờ duyệt', tone: 'warning' },
  in_review: { label: 'Đang xử lý', tone: 'info' },
  changes_requested: { label: 'Cần bổ sung', tone: 'warning' },
  rejected: { label: 'Bị từ chối', tone: 'danger' },
  approved: { label: 'Đã xác thực', tone: 'success' },
  revoked: { label: 'Đã thu hồi', tone: 'danger' },
  expired: { label: 'Hết hiệu lực', tone: 'warning' },
}

export const DOCUMENT_STATUS = {
  pending: { label: 'Chờ duyệt', tone: 'warning' },
  changes_requested: { label: 'Cần bổ sung', tone: 'warning' },
  rejected: { label: 'Bị từ chối', tone: 'danger' },
  approved: { label: 'Đã duyệt', tone: 'success' },
}

export const VERIFICATION_CHECK_LABELS = {
  email_verified: 'Email đã xác minh',
  registration_completed: 'Đăng ký hồ sơ NTD hoàn tất',
  phone_verified: 'Số điện thoại đã xác minh',
  company_linked: 'Đã liên kết công ty',
  representative_documents_submitted: 'Đã nộp giấy tờ đại diện',
  business_documents_approved: 'Giấy tờ doanh nghiệp đã được duyệt',
  candidate_dpa_approved: 'Văn bản xử lý dữ liệu đã được duyệt',
  dpa_accepted: 'Đã chấp nhận DPA nền tảng',
}

export function verificationStatusMeta(status) {
  return EMPLOYER_VERIFICATION_STATUS[status] || {
    label: status || 'Chưa xác định',
    tone: 'neutral',
  }
}

/** Tone của design system cho trạng thái hồ sơ, giấy tờ và yêu cầu cập nhật công ty (`submitted`). */
export function verificationStatusTone(status) {
  if (status === 'submitted') return 'warning'
  return (EMPLOYER_VERIFICATION_STATUS[status] || DOCUMENT_STATUS[status])?.tone ?? 'neutral'
}

export function documentStatusMeta(status) {
  return DOCUMENT_STATUS[status] || {
    label: status || 'Chưa xác định',
    tone: 'neutral',
  }
}
