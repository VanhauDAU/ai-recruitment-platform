// Kiểm tra một tài liệu CV (nội dung, layout, style) trước khi lưu phiên bản.
import { CV_FONT_FAMILIES, CV_TEXT_ALIGNS } from './document'
import { getSectionDefinition } from './section-registry'

const ALLOWED_FONTS = new Set(CV_FONT_FAMILIES)
const ALIGNS = new Set(CV_TEXT_ALIGNS)
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/
const YEAR_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^[+()\d\s.-]{7,20}$/
const HTTP_URL = /^https?:\/\/[^\s]+\.[^\s]+$/i

export function validateCvDocument(document) {
  const errors = []
  const { content_json: content, layout_json: layout, style_json: style } = document || {}
  if (!content || !Array.isArray(content.sections)) return ['Nội dung CV không hợp lệ.']
  const personal = content.personal_info || {}
  if (personal.email && !EMAIL.test(personal.email)) errors.push('Email trong thông tin cá nhân chưa đúng định dạng.')
  if (personal.phone && !PHONE.test(personal.phone)) errors.push('Số điện thoại trong thông tin cá nhân chưa hợp lệ.')
  if (personal.website && !HTTP_URL.test(personal.website)) errors.push('Website trong thông tin cá nhân phải là URL http:// hoặc https:// hợp lệ.')
  if (personal.avatar_position && (
    typeof personal.avatar_position !== 'object'
    || ['x', 'y'].some((key) => !Number.isFinite(personal.avatar_position[key]) || personal.avatar_position[key] < 0 || personal.avatar_position[key] > 100)
  )) errors.push('Vị trí ảnh đại diện phải nằm trong khoảng từ 0 đến 100.')
  if (personal.avatar_size_mm !== undefined && (!Number.isFinite(personal.avatar_size_mm) || personal.avatar_size_mm < 20 || personal.avatar_size_mm > 80)) errors.push('Kích thước ảnh đại diện phải từ 20 đến 80 mm.')
  if (personal.avatar_zoom !== undefined && (!Number.isFinite(personal.avatar_zoom) || personal.avatar_zoom < 1 || personal.avatar_zoom > 3)) errors.push('Mức phóng ảnh đại diện phải từ 1 đến 3.')
  const instanceIds = new Set()
  const itemIds = new Set()
  const sectionCounts = {}
  for (const section of content.sections) {
    const definition = getSectionDefinition(section.section_key)
    if (!definition) { errors.push(`Section không được hỗ trợ: ${section.section_key || 'trống'}.`); continue }
    if (!section.instance_id || instanceIds.has(section.instance_id)) errors.push('Mỗi section phải có instance ID duy nhất.')
    instanceIds.add(section.instance_id)
    sectionCounts[section.section_key] = (sectionCounts[section.section_key] || 0) + 1
    if (!definition.allowMultiple && sectionCounts[section.section_key] > 1) errors.push(`${definition.displayName} chỉ được có một section.`)
    if (typeof section.enabled !== 'boolean') errors.push(`${section.title || definition.displayName} phải có trạng thái bật/tắt hợp lệ.`)
    if (!Array.isArray(section.items) || (section.enabled && definition.requiresItems && section.items.length === 0)) errors.push(`${section.title || definition.displayName} cần có ít nhất một item khi được bật.`)
    for (const item of section.items || []) {
      if (!item || typeof item !== 'object') { errors.push(`${section.title || definition.displayName} có item không hợp lệ.`); continue }
      if (!item.item_id || itemIds.has(item.item_id)) errors.push('Mỗi item phải có ID duy nhất.')
      itemIds.add(item.item_id)
      for (const key of ['start_date', 'end_date']) if (item[key] !== null && item[key] !== undefined && !YEAR_MONTH.test(item[key])) errors.push(`${section.title || definition.displayName}: ${key} phải có dạng YYYY-MM.`)
      if (item.start_date && item.end_date && YEAR_MONTH.test(item.start_date) && YEAR_MONTH.test(item.end_date) && item.end_date < item.start_date) errors.push(`${section.title || definition.displayName}: thời gian kết thúc không được trước thời gian bắt đầu.`)
      if (item.description && !isValidRichText(item.description)) errors.push(`${section.title || definition.displayName} có rich text không hợp lệ.`)
    }
  }
  if (content.schema_version !== 1 || !content.locale) errors.push('Nội dung phải dùng schema version 1 và có locale.')
  const inlineTextStyles = content.inline_text_styles || {}
  if (typeof inlineTextStyles !== 'object' || Array.isArray(inlineTextStyles) || Object.entries(inlineTextStyles).some(([key, marks]) => !key || !validMarks(marks, { allowAlign: true }))) errors.push('Định dạng input ngắn không hợp lệ.')
  if (!layout?.page || layout.schema_version !== 1 || layout.page.size !== 'A4' || typeof layout.page.margin_mm !== 'number' || !Array.isArray(layout.regions) || !layout.regions.length) errors.push('Layout phải có trang A4, margin số và ít nhất một vùng.')
  else {
    const assigned = new Set()
    const regionIds = new Set()
    const rowWidths = new Map()
    for (const region of layout.regions) {
      if (!region.id || regionIds.has(region.id) || !Number.isFinite(region.width_percent) || region.width_percent <= 0 || region.width_percent > 100) errors.push('Mỗi vùng layout phải có ID và độ rộng hợp lệ.')
      const row = region.row ?? 0
      if (!Number.isInteger(row) || row < 0) errors.push('Row của vùng layout phải là số nguyên không âm.')
      rowWidths.set(row, (rowWidths.get(row) || 0) + Number(region.width_percent || 0))
      regionIds.add(region.id)
      if (!Array.isArray(region.section_instance_ids)) { errors.push('Mỗi vùng layout phải có danh sách section.'); continue }
      for (const instanceId of region.section_instance_ids) {
        if (!instanceIds.has(instanceId) || assigned.has(instanceId)) errors.push('Layout chứa section reference không hợp lệ.')
        assigned.add(instanceId)
      }
    }
    if ([...rowWidths.values()].some((width) => Math.abs(width - 100) > 0.01)) errors.push('Tổng độ rộng các vùng trong mỗi hàng phải bằng 100%.')
    const hidden = layout.hidden_section_instance_ids || []
    if (!Array.isArray(hidden) || new Set(hidden).size !== hidden.length || hidden.some((instanceId) => !instanceIds.has(instanceId) || assigned.has(instanceId))) errors.push('Danh sách section ẩn không hợp lệ.')
    const itemOrders = layout.item_orders || {}
    if (typeof itemOrders !== 'object' || Array.isArray(itemOrders)) errors.push('Thứ tự item trong layout không hợp lệ.')
    else for (const [sectionId, order] of Object.entries(itemOrders)) {
      const section = content.sections.find((candidate) => candidate.instance_id === sectionId)
      const knownItemIds = new Set(section?.items?.map((item) => item.item_id) || [])
      if (!section || !Array.isArray(order) || order.length !== knownItemIds.size || new Set(order).size !== order.length || order.some((itemId) => !knownItemIds.has(itemId))) errors.push('Layout chứa thứ tự item không hợp lệ.')
    }
  }
  if (!style || style.schema_version !== 1 || !HEX_COLOR.test(style.theme_color || '') || !ALLOWED_FONTS.has(style.font_family) || typeof style.font_scale !== 'number' || style.font_scale < 0.8 || style.font_scale > 1.4 || typeof style.line_height !== 'number' || style.line_height < 1 || style.line_height > 2 || !style.section_overrides || typeof style.section_overrides !== 'object' || Array.isArray(style.section_overrides)) errors.push('Màu chủ đề, phông chữ hoặc style không hợp lệ.')
  return [...new Set(errors)]
}

function validMarks(marks = {}, { allowAlign = false } = {}) {
  if (!marks || typeof marks !== 'object' || Array.isArray(marks)) return false
  const allowed = new Set(['bold', 'italic', 'underline', 'font_family', 'font_size_pt', 'color', ...(allowAlign ? ['align'] : [])])
  if (Object.keys(marks).some((key) => !allowed.has(key))) return false
  if ('align' in marks && !ALIGNS.has(marks.align)) return false
  if (['bold', 'italic', 'underline'].some((key) => key in marks && typeof marks[key] !== 'boolean')) return false
  if ('font_family' in marks && !ALLOWED_FONTS.has(marks.font_family)) return false
  if ('font_size_pt' in marks && (typeof marks.font_size_pt !== 'number' || marks.font_size_pt < 8 || marks.font_size_pt > 32)) return false
  return !('color' in marks) || HEX_COLOR.test(marks.color)
}

function isValidRichText(value) {
  if (!value || !Array.isArray(value.content) || !['rich_text_v1', 'rich_text_v2'].includes(value.format)) return false
  return value.content.every((block) => {
    if (!block || !['bullet', 'paragraph'].includes(block.type) || typeof block.text !== 'string' || block.text.includes('<') || block.text.includes('>')) return false
    if ('align' in block && !ALIGNS.has(block.align)) return false
    if (value.format === 'rich_text_v1') return true
    return Array.isArray(block.runs)
      && block.runs.every((run) => run && typeof run.text === 'string' && validMarks(run.marks || {}))
      && block.runs.map((run) => run.text).join('') === block.text
  })
}
