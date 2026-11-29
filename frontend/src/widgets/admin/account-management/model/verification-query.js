import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import dayjs from '@/shared/lib/dayjs'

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

export const verificationOrderingOptions = () => [
  { value: '-submitted_at', label: m.admin_verify_queue_order_newest() },
  { value: 'submitted_at', label: m.admin_verify_queue_order_oldest() },
  { value: 'recruiter__user__full_name', label: m.admin_verify_queue_order_name() },
  { value: 'company__company_name', label: m.admin_verify_queue_order_company() },
  { value: 'status', label: m.admin_verify_queue_order_status() },
  { value: '-current_document_count', label: m.admin_verify_queue_order_docs() },
]

export const VERIFICATION_STATUS_TONES = {
  draft: 'slate',
  pending: 'amber',
  in_review: 'sky',
  changes_requested: 'orange',
  approved: 'emerald',
  rejected: 'red',
  revoked: 'red',
  expired: 'orange',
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
  submitted_range: [],
}

export function optionLabel(options, value) {
  return options.find((item) => item.value === value)?.label || value
}

export function formatVerificationRange(range) {
  if (range?.length !== 2) return ''
  return `${formatDateTime(range[0].toISOString(), { dateStyle: 'short', timeStyle: undefined })} – ${formatDateTime(range[1].toISOString(), { dateStyle: 'short', timeStyle: undefined })}`
}

export function verificationFiltersFromQuery(searchParams) {
  const page = Number(searchParams.get(VERIFICATION_QUERY_KEYS.page) || 1)
  const submittedFrom = searchParams.get(VERIFICATION_QUERY_KEYS.submitted_from)
  const submittedTo = searchParams.get(VERIFICATION_QUERY_KEYS.submitted_to)
  return {
    q: searchParams.get(VERIFICATION_QUERY_KEYS.q) || '',
    status: searchParams.get(VERIFICATION_QUERY_KEYS.status) || DEFAULT_VERIFICATION_STATUS,
    document_type: searchParams.get(VERIFICATION_QUERY_KEYS.document_type) || '',
    phone_verified: searchParams.get(VERIFICATION_QUERY_KEYS.phone_verified) || '',
    age: searchParams.get(VERIFICATION_QUERY_KEYS.age) || '',
    ordering: searchParams.get(VERIFICATION_QUERY_KEYS.ordering) || DEFAULT_VERIFICATION_ORDERING,
    company: searchParams.get('company') || '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
    submitted_range: submittedFrom && submittedTo ? [dayjs(submittedFrom), dayjs(submittedTo)] : [],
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
  }
  if (filters.submitted_range?.length === 2) {
    result.submitted_from = filters.submitted_range[0].format('YYYY-MM-DD')
    result.submitted_to = filters.submitted_range[1].format('YYYY-MM-DD')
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
    || filters.submitted_range?.length === 2
    || filters.status !== DEFAULT_VERIFICATION_STATUS
    || filters.ordering !== DEFAULT_VERIFICATION_ORDERING,
  )
}

export function verificationWaitTone(submittedAt) {
  if (!submittedAt) return 'muted'
  const elapsedHours = (Date.now() - new Date(submittedAt).getTime()) / 3_600_000
  if (Number.isNaN(elapsedHours)) return 'muted'
  if (elapsedHours >= 72) return 'red'
  if (elapsedHours >= 24) return 'amber'
  return 'muted'
}
