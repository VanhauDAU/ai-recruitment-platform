export const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'pending', label: 'Đang chờ xử lý' },
  { value: 'verified', label: 'Đã xác minh' },
  { value: 'grace', label: 'Trong thời gian gia hạn' },
  { value: 'rejected', label: 'Bị từ chối' },
  { value: 'revoked', label: 'Đã thu hồi' },
  { value: 'expired', label: 'Đã hết hạn' },
  { value: 'legacy_inferred', label: 'Dữ liệu cũ cần xác minh' },
]

export const METHOD_OPTIONS = [
  { value: '', label: 'Tất cả phương thức' },
  { value: 'dns_txt', label: 'DNS TXT' },
  { value: 'admin_manual', label: 'Duyệt thủ công' },
  { value: 'legacy_inferred', label: 'Dữ liệu cũ' },
]

export const METHOD_LABELS = Object.fromEntries(METHOD_OPTIONS.map((item) => [item.value, item.label]))

// Ô số liệu kiêm bộ lọc nhanh (trạng thái + phương thức).
export const SUMMARY_TILES = [
  { key: 'manual_pending', label: 'Chờ duyệt thủ công', filter: { status: 'pending', method: 'admin_manual' } },
  { key: 'dns_pending', label: 'Chờ kiểm tra DNS', filter: { status: 'pending', method: 'dns_txt' } },
  { key: 'verified', label: 'Đã xác minh', filter: { status: 'verified', method: '' } },
]

export const ACTION_COPY = {
  approve_manual: { title: 'Duyệt xác minh domain thủ công', confirm: 'Duyệt domain', danger: false },
  reject_manual: { title: 'Từ chối xác minh domain', confirm: 'Từ chối domain', danger: true },
  revoke: { title: 'Thu hồi xác minh domain', confirm: 'Thu hồi xác minh', danger: true },
}

/** Yêu cầu duyệt thủ công đang chờ admin quyết định. */
export const isManualPending = (claim) => claim.status === 'pending'
  && claim.method === 'admin_manual'
  && Boolean(claim.manual_review_requested_at)
