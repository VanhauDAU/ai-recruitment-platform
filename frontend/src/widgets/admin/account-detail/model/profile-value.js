import { companyValueLabel } from '@/entities/account/employer-profile'
import { formatDateTime } from '@/shared/lib/date-time'

export const isProfileValueEmpty = (value) => (
  value === null || value === undefined || value === ''
  || (Array.isArray(value) && value.length === 0)
)

// Object lồng (company, job_preference) có khối riêng; mảng hiện thành danh sách.
export const isScalarProfileField = (value) => (
  value !== undefined && (Array.isArray(value) || typeof value !== 'object')
)

export const hasProfileFields = (data, labels) => (
  Object.keys(labels).some((key) => isScalarProfileField(data?.[key]))
)

export function displayProfileValue(field, value) {
  if (isProfileValueEmpty(value)) return 'Chưa cập nhật'
  if (typeof value === 'boolean') return value ? 'Có' : 'Không'
  if (Array.isArray(value)) {
    return value
      .map((item) => companyValueLabel(field, item?.name || item))
      .filter(Boolean)
      .join(', ')
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return formatDateTime(value)
  }
  return String(companyValueLabel(field, value))
}
