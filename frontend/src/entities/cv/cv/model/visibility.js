import { formatPositionValue } from './position-details'

// Quy tắc ẩn/hiện dùng chung cho bản in (preview, PDF) và editor: editor ẩn đúng
// những gì bản in ẩn để hai bên có cùng chiều cao và cùng điểm ngắt trang.
export const CONTACT_FIELDS = Object.freeze(['email', 'phone', 'date_of_birth', 'address', 'website'])

export function contactValues(personal) {
  return CONTACT_FIELDS.filter((field) => Boolean(personal[field]))
}

export function hasValue(value) {
  if (typeof value === 'string') return Boolean(value.trim())
  if (!value || typeof value !== 'object') return Boolean(value)
  if (Array.isArray(value.content)) return value.content.some((block) => hasValue(block.text) || (block.runs || []).some((run) => hasValue(run.text)))
  return Object.values(value).some((entry) => hasValue(entry))
}

export function hasItemContent(item) {
  return Object.entries(item || {}).some(([key, value]) => key !== 'item_id' && hasValue(value))
}

export function sectionHasVisibleContent(section, personal, assets) {
  if (section.section_key === 'nameplate') return hasValue(personal.full_name) || hasValue(personal.headline)
  if (section.section_key === 'contact') return contactValues(personal).length > 0
  if (section.section_key === 'avatar') return Boolean(assets?.[personal.avatar_asset_id]?.url)
  if (section.section_key === 'position_details') return (section.items || []).some(formatPositionValue)
  return (section.items || []).some(hasItemContent)
}
