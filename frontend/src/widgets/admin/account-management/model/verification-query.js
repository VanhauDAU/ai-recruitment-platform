import { m } from '@/shared/config/i18n'
import { formatDate } from '@/shared/lib/format'

export const VERIFICATION_PAGE_SIZE = 20
export const DEFAULT_VERIFICATION_STATUS = 'actionable'
export const DEFAULT_VERIFICATION_ORDERING = '-submitted_at'

export const VERIFICATION_QUERY_KEYS = {
  q: 'verify_q',
  status: 'verify_status',
  document_type: 'verify_document',
  phone_verified: 'verify_phone',
  age: 'verify_age',
  submitted_from: 'verify_from',
  submitted_to: 'verify_to',
  page: 'verify_page',
  ordering: 'verify_ordering',
}

export const verificationStatusOptions = () => [
  { value: 'actionable', label: m.admin_verify_queue_status_actionable() },
  { value: 'all', label: m.admin_verify_queue_status_all() },
  { value: 'pending', label: m.admin_verify_queue_status_pending() },
  { value: 'in_review', label: m.admin_verify_queue_status_in_review() },
  { value: 'changes_requested', label: m.admin_verify_queue_status_changes_requested() },
  { value: 'approved', label: m.admin_verify_queue_status_approved() },
  { value: 'rejected', label: m.admin_verify_queue_status_rejected() },
  { value: 'revoked', label: m.admin_verify_queue_status_revoked() },
  { value: 'expired', label: m.admin_verify_queue_status_expired() },
]

export const verificationDocumentOptions = () => [
  { value: '', label: m.admin_verify_queue_doc_all() },
  { value: 'business_registration', label: m.admin_verify_queue_doc_business() },
  { value: 'authorization_letter', label: m.admin_verify_queue_doc_auth() },
  { value: 'identity_document', label: m.admin_verify_queue_doc_id() },
  { value: 'data_processing_agreement', label: m.admin_verify_queue_doc_dpa() },
]

export const verificationPhoneOptions = () => [
  { value: '', label: m.admin_verify_queue_phone_all() },
  { value: 'true', label: m.admin_verify_queue_phone_verified_opt() },
  { value: 'false', label: m.admin_verify_queue_phone_unverified_opt() },
]

export const verificationAgeOptions = () => [
  { value: '', label: m.admin_verify_queue_age_all() },
  { value: 'under_24h', label: m.admin_verify_queue_age_under_24h() },
  { value: '24_72h', label: m.admin_verify_queue_age_24_72h() },
  { value: 'over_72h', label: m.admin_verify_queue_age_over_72h() },
]

// Tone của Badge theo trạng thái hồ sơ xác thực.
export const VERIFICATION_STATUS_TONES = {
  pending: 'warning',
  in_review: 'info',
  changes_requested: 'warning',
  approved: 'success',
  rejected: 'danger',
  revoked: 'danger',
  expired: 'warning',
}

export const DEFAULT_VERIFICATION_FILTERS = {
  q: '',
  status: DEFAULT_VERIFICATION_STATUS,
  document_type: '',
  phone_verified: '',
  age: '',
  ordering: DEFAULT_VERIFICATION_ORDERING,
  company: '',
  page: 1,
  submitted_from: '',
  submitted_to: '',
}

export function optionLabel(options, value) {
  return options.find((item) => item.value === value)?.label || value
}

export function formatVerificationRange(filters) {
  return filters.submitted_from ? `${formatDate(filters.submitted_from)} – ${formatDate(filters.submitted_to)}` : ''
}

export function verificationFiltersFromQuery(searchParams) {
  const page = Number(searchParams.get(VERIFICATION_QUERY_KEYS.page) || 1)
  const submittedFrom = searchParams.get(VERIFICATION_QUERY_KEYS.submitted_from)
  const submittedTo = searchParams.get(VERIFICATION_QUERY_KEYS.submitted_to)
  const hasRange = Boolean(submittedFrom && submittedTo)
  return {
    q: searchParams.get(VERIFICATION_QUERY_KEYS.q) || '',
    status: searchParams.get(VERIFICATION_QUERY_KEYS.status) || DEFAULT_VERIFICATION_STATUS,
    document_type: searchParams.get(VERIFICATION_QUERY_KEYS.document_type) || '',
    phone_verified: searchParams.get(VERIFICATION_QUERY_KEYS.phone_verified) || '',
    age: searchParams.get(VERIFICATION_QUERY_KEYS.age) || '',
    ordering: searchParams.get(VERIFICATION_QUERY_KEYS.ordering) || DEFAULT_VERIFICATION_ORDERING,
    company: searchParams.get('company') || '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
    submitted_from: hasRange ? submittedFrom : '',
    submitted_to: hasRange ? submittedTo : '',
  }
}

export function buildVerificationApiParams(filters, search) {
  const result = {
    page: filters.page,
    q: search,
    status: filters.status === 'all' ? '' : filters.status,
    document_type: filters.document_type,
    phone_verified: filters.phone_verified,
    age: filters.age,
    ordering: filters.ordering,
    company: filters.company.trim(),
    submitted_from: filters.submitted_from,
    submitted_to: filters.submitted_to,
  }
  return Object.fromEntries(
    Object.entries(result).filter(([, value]) => value !== '' && value != null),
  )
}

export function activeVerificationTile(filters) {
  if (filters.status === 'actionable' && filters.age === 'over_72h') return 'overdue'
  if (['actionable', 'changes_requested', 'approved', 'rejected'].includes(filters.status) && !filters.age) {
    return filters.status
  }
  return ''
}

export function activeVerificationQuickChip(filters) {
  if (filters.age) return filters.age
  if (filters.phone_verified === 'false') return 'unverified_phone'
  return ''
}

export function hasCustomVerificationFilters(filters) {
  return Boolean(
    filters.q.trim()
    || filters.document_type
    || filters.phone_verified
    || filters.age
    || filters.company.trim()
    || filters.submitted_from
    || filters.status !== DEFAULT_VERIFICATION_STATUS
    || filters.ordering !== DEFAULT_VERIFICATION_ORDERING,
  )
}

// Hồ sơ đang chờ admin: trạng thái chờ/đang xử lý, hoặc NTD vừa nộp lại giấy tờ.
export function canReviewVerification(row) {
  return ['pending', 'in_review'].includes(row.status) || row.pending_document_count > 0
}

export function verificationWaitTone(submittedAt) {
  if (!submittedAt) return 'muted'
  const elapsedHours = (Date.now() - new Date(submittedAt).getTime()) / 3_600_000
  if (Number.isNaN(elapsedHours)) return 'muted'
  if (elapsedHours >= 72) return 'danger'
  if (elapsedHours >= 24) return 'warning'
  return 'muted'
}
