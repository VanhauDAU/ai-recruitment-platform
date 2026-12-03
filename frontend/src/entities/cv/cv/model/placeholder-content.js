import { getCvUiText, getSectionDisplayName } from './section-registry'
import { hasValue } from './visibility'

const PERSONAL_FIELDS = ['full_name', 'headline', 'email', 'phone', 'address']
// Trường không phải chữ hiển thị (mức kỹ năng, ngày) giữ nguyên.
const SKIPPED_FIELDS = new Set(['item_id', 'level', 'start_date', 'end_date'])
const DESCRIPTION_HINTS = {
  experience: 'description_hint_experience',
  education: 'description_hint_education',
  projects: 'description_hint_projects',
}
const paragraph = (text) => ({ format: 'rich_text_v1', content: [{ type: 'paragraph', text }] })

function placeholderFor(sectionKey, field, value, locale) {
  if (value && typeof value === 'object' && Array.isArray(value.content)) {
    return paragraph(getCvUiText(DESCRIPTION_HINTS[sectionKey] || 'description_hint', locale))
  }
  if (typeof value !== 'string') return value
  if (sectionKey === 'summary') return getCvUiText('summary_hint', locale)
  if (sectionKey === 'skills' && field === 'name') return getSectionDisplayName('skills', locale)
  return getCvUiText(field, locale)
}

/**
 * Bản xem trước của CV trống: ô chưa có nội dung hiện chữ gợi ý ("Họ và tên", "Vị trí
 * công việc"…) để thấy bố cục của mẫu — bản in ẩn mọi mục trống nên nếu không trang trắng.
 * Chỉ dùng để xem; CV tạo ra vẫn trống.
 */
export function withPlaceholderContent(document) {
  const content = document.content_json
  const locale = content.locale
  const personal = { ...content.personal_info }
  for (const field of PERSONAL_FIELDS) if (!hasValue(personal[field])) personal[field] = getCvUiText(field, locale)
  const sections = (content.sections || []).map((section) => ({
    ...section,
    items: (section.items || []).map((item) => Object.fromEntries(Object.entries(item).map(([field, value]) => (
      SKIPPED_FIELDS.has(field) || hasValue(value) ? [field, value] : [field, placeholderFor(section.section_key, field, value, locale)]
    )))),
  }))
  return { ...document, content_json: { ...content, personal_info: personal, sections } }
}
