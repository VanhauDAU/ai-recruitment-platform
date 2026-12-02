import { m } from '@/shared/config/i18n'

export const COMPANY_FORM_FIELDS = [
  'business_type', 'tax_code', 'company_name', 'trade_name',
  'trade_name_same_as_registered', 'has_no_logo', 'website_url', 'has_no_website', 'email',
  'phone', 'address', 'company_size', 'description', 'employee_benefits',
  'markets', 'target_customers', 'founded_year', 'industries', 'primary_industry',
]

export const DEFAULT_COMPANY_FORM = {
  business_type: 'enterprise',
  has_no_website: false,
  has_no_logo: false,
  trade_name_same_as_registered: true,
  markets: [],
  target_customers: [],
  description: '',
  employee_benefits: '',
}

export const COMPANY_DESCRIPTION_MIN_LENGTH = 500

export function companyTaxCodeValidationError(value) {
  const taxCode = String(value ?? '')
  if (!taxCode.trim()) return m.employer_company_tax_code_required()
  if (!/^\d+$/.test(taxCode)) return m.employer_company_tax_code_digits()
  if (![10, 13].includes(taxCode.length)) return m.employer_company_tax_code_length()
  return ''
}

export function companyDescriptionTextLength(value) {
  const html = String(value ?? '')
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().length
  }
  const document = new DOMParser().parseFromString(html, 'text/html')
  return (document.body.textContent || '').replace(/\s+/g, ' ').trim().length
}

// minLength lấy từ SiteSetting company_description_min_length (backend kiểm cùng giá trị).
export function companyDescriptionValidationError(value, minLength = COMPANY_DESCRIPTION_MIN_LENGTH) {
  const length = companyDescriptionTextLength(value)
  if (!length) return m.employer_company_description_required()
  if (length < minLength) {
    return m.employer_company_description_min_length({ min: minLength, length })
  }
  return ''
}

export function companyToForm(company = {}, pendingChanges = {}) {
  const base = {
    ...DEFAULT_COMPANY_FORM,
    ...Object.fromEntries(COMPANY_FORM_FIELDS.map((field) => [field, company[field]])),
    has_no_logo: Boolean(company.has_no_logo),
    industries: (company.industries_detail || []).map((item) => item.id),
    primary_industry: company.primary_industry_id
      || (company.industries_detail || []).find((item) => item.is_primary)?.id,
    markets: company.markets || [],
    target_customers: company.target_customers || [],
  }
  return {
    ...base,
    ...Object.fromEntries(
      COMPANY_FORM_FIELDS
        .filter((field) => Object.hasOwn(pendingChanges, field))
        .map((field) => [field, pendingChanges[field]]),
    ),
  }
}

export function buildCompanyChanges(values, company, { pendingChanges = {} } = {}) {
  const before = companyToForm(company)
  const keepsExistingTradeName = (
    values.trade_name_same_as_registered === true
    && before.trade_name_same_as_registered === true
    && values.company_name === before.company_name
    && !Object.hasOwn(pendingChanges, 'trade_name')
  )
  return Object.fromEntries(COMPANY_FORM_FIELDS.flatMap((field) => {
    // Dữ liệu legacy có thể đánh dấu tên thương mại trùng tên pháp lý nhưng hai
    // chuỗi đang lệch nhau. Không biến việc gửi một trường khác thành yêu cầu
    // sửa tên thương mại ngoài ý muốn của người dùng.
    if (field === 'trade_name' && keepsExistingTradeName) return []
    const current = values[field] ?? (Array.isArray(before[field]) ? [] : '')
    const previous = before[field] ?? (Array.isArray(current) ? [] : '')
    return JSON.stringify(current) === JSON.stringify(previous) ? [] : [[field, current]]
  }))
}

export function hasCompanyFormValueChanges(values = {}, initialValues = {}) {
  return COMPANY_FORM_FIELDS.some((field) => {
    const initial = initialValues[field]
    const current = values[field] ?? (Array.isArray(initial) ? [] : '')
    const previous = initial ?? (Array.isArray(current) ? [] : '')
    return JSON.stringify(current) !== JSON.stringify(previous)
  })
}

/** Giá trị mở form: hồ sơ công ty (đè bản chờ duyệt của tôi) hoặc mặc định khi tạo mới. */
export function companyFormDefaults(company, pendingChanges) {
  return company ? companyToForm(company, pendingChanges || {}) : { ...DEFAULT_COMPANY_FORM }
}

/** Đưa giá trị form về payload: bỏ website khi không có, tên thương mại theo tên pháp lý khi trùng. */
export function normalizeCompanyValues(values) {
  return {
    ...values,
    website_url: values.has_no_website ? '' : values.website_url,
    trade_name: values.trade_name_same_as_registered ? values.company_name : values.trade_name,
    employee_benefits: values.employee_benefits || '',
  }
}

/** Đổi tên đăng ký hoặc mã số thuế cần lý do và giấy tờ chứng minh. */
export function isSensitiveCompanyChange(values, company) {
  return Boolean(company) && (values.company_name !== company.company_name || values.tax_code !== company.tax_code)
}

/**
 * Tên thương mại bắt buộc khi không trùng tên pháp lý — trừ dữ liệu cũ chưa từng có tên thương
 * mại: chỉ bắt buộc khi người dùng đụng tới hoặc yêu cầu đang chờ đã đổi trường đó.
 */
export function isTradeNameRequired(values, { company, pendingChanges = {}, touched = false }) {
  if (values.trade_name_same_as_registered) return false
  return !company
    || Boolean(company.trade_name?.trim())
    || touched
    || Object.hasOwn(pendingChanges, 'trade_name')
    || Object.hasOwn(pendingChanges, 'trade_name_same_as_registered')
}

export const COMPANY_PHONE_PATTERN = /^\+?[0-9 .()-]{8,20}$/
export const COMPANY_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isWebsiteUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

/** Giấy tờ chứng minh (tên thương mại, thay đổi pháp lý): ảnh hoặc PDF tối đa 5 MB. */
export const PROOF_FILE_ACCEPT = '.jpeg,.jpg,.png,.pdf'

export function validateProofFile(file) {
  const extension = file?.name?.split('.').pop()?.toLowerCase()
  if (!['jpeg', 'jpg', 'png', 'pdf'].includes(extension)) return m.employer_company_form_proof_file_type()
  if (file.size > 5 * 1024 * 1024) return m.employer_company_form_proof_file_size()
  return ''
}

export const COMPANY_IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp'
export const COMPANY_GALLERY_LIMIT = 10

export function validateCompanyImage(file) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp']
  if (!allowed.includes(file.type)) return m.employer_company_image_type()
  if (file.size > 5 * 1024 * 1024) return m.employer_company_image_size()
  return ''
}
