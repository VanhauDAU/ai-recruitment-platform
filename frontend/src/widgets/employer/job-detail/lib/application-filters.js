import { RECRUITER_APPLICATION_STATUS_LABELS } from '@/entities/application/application'
import { hasPreferenceConsent } from '@/entities/system/consent'
import { m } from '@/shared/config/i18n'

/**
 * Chip lọc ở tab hồ sơ của một tin. Trạng thái chưa có ai thì ẩn (trừ khi đang chọn) để
 * quy trình ngắn không hiện một dãy số 0.
 */
export function applicationFilterChips(summary, selected) {
  const statuses = Object.entries(RECRUITER_APPLICATION_STATUS_LABELS)
    .map(([value, label]) => ({ value, label, count: summary.by_status?.[value] || 0 }))
    .filter((chip) => chip.count > 0 || chip.value === selected)
  return [
    { value: 'all', label: m.employer_job_detail_filter_all(), count: summary.total },
    { value: 'unanswered', label: m.employer_job_detail_filter_unanswered(), count: summary.unanswered },
    ...statuses,
  ]
}

/** Khóa chip → `scope` (nhóm suy ra) hoặc `status` của API hồ sơ phía NTD. */
export function applicationFilterParams(key) {
  if (!key || key === 'all') return {}
  if (key === 'unanswered') return { scope: 'unanswered' }
  return RECRUITER_APPLICATION_STATUS_LABELS[key] ? { status: key } : {}
}

// Sắp xếp theo tiêu đề cột của bảng ↔ `ordering` của API hồ sơ (newest | oldest | ai_match).
const API_ORDERING = { applied_at: 'oldest', '-applied_at': 'newest', ai_match: 'ai_match', '-ai_match': 'ai_match' }
const TABLE_ORDERING = { oldest: 'applied_at', ai_match: '-ai_match' }

export function apiOrdering(tableOrdering) {
  return API_ORDERING[tableOrdering] || 'newest'
}

// Cách sắp xếp NTD chọn lần trước (cần đồng ý lưu tùy chọn); mặc định mới nhất.
const ORDERING_STORAGE_KEY = 'procv_employer_cv_ordering'

export function storedTableOrdering() {
  try {
    return TABLE_ORDERING[window.localStorage.getItem(ORDERING_STORAGE_KEY)] || ''
  } catch {
    return ''
  }
}

export function storeTableOrdering(tableOrdering) {
  if (!hasPreferenceConsent()) return
  try {
    window.localStorage.setItem(ORDERING_STORAGE_KEY, apiOrdering(tableOrdering))
  } catch {
    // Trình duyệt chặn lưu: chỉ mất việc nhớ lựa chọn.
  }
}
