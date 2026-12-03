import { formatDate } from '@/shared/lib/format'

export const BOOLEAN_OPTIONS = [
  { value: '', label: 'Tất cả' },
  { value: 'true', label: 'Có' },
  { value: 'false', label: 'Không' },
]

export const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'active', label: 'Đang hoạt động' },
  { value: 'pending', label: 'Chờ kích hoạt' },
  { value: 'inactive,banned', label: 'Bị hạn chế' },
  { value: 'inactive', label: 'Tạm khóa' },
  { value: 'banned', label: 'Đã cấm' },
]

export const COMPANY_STATE_OPTIONS = [
  { value: '', label: 'Mọi trạng thái liên kết' },
  { value: 'linked', label: 'Đã liên kết công ty' },
  { value: 'missing', label: 'Chưa liên kết công ty' },
]

export const VERIFICATION_OPTIONS = [
  { value: '', label: 'Mọi trạng thái xác thực' },
  { value: 'none', label: 'Chưa có hồ sơ' },
  { value: 'draft', label: 'Chưa nộp' },
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'in_review', label: 'Đang xử lý' },
  { value: 'changes_requested', label: 'Cần bổ sung' },
  { value: 'approved', label: 'Đã xác thực' },
  { value: 'rejected', label: 'Bị từ chối' },
]

// Điều kiện của bộ lọc nâng cao (đếm trên nút "Bộ lọc"); khoảng ngày là một cặp from/to.
const ADVANCED_FIELDS = [
  'email_verified',
  'has_active_session',
  'company',
  'company_state',
  'verification_status',
  ['created_from', 'created_to'],
  ['last_login_from', 'last_login_to'],
]
const RECRUITER_ONLY = ['company', 'company_state', 'verification_status']

const advancedFields = (recruiterOnly) => (
  recruiterOnly ? ADVANCED_FIELDS : ADVANCED_FIELDS.filter((field) => !RECRUITER_ONLY.includes(field))
)

export const advancedCount = (filters, recruiterOnly) => advancedFields(recruiterOnly)
  .filter((field) => (Array.isArray(field) ? filters[field[0]] : filters[field]?.trim()))
  .length

export const clearedAdvanced = () => Object.fromEntries(ADVANCED_FIELDS.flat().map((key) => [key, '']))

// Giá trị rỗng vẫn khớp option "Tất cả" nên phải loại trước khi dựng chip.
export const labelOf = (options, value) => (
  value ? options.find((item) => item.value === value)?.label : undefined
)

export const rangeText = (from, to) => (from ? `${formatDate(from)} → ${formatDate(to || from)}` : '')
