import { getSectionDefinition, getSectionDisplayName, SECTION_REGISTRY } from './section-registry'

const BASIC_EDITOR_SECTION_KEYS = Object.freeze(['summary', 'experience', 'skills'])
// Font chọn được trong editor (đóng gói OFL, cv-fonts.css) — khớp CV_FONT_FAMILIES
// của backend (cv_templates/models/content_schema.py).
export const CV_FONT_FAMILIES = Object.freeze(['Inter', 'Roboto', 'Be Vietnam Pro', 'Lora'])
// Căn lề: của cả ô ngắn (định dạng ô) hoặc của từng đoạn trong mô tả; mặc định trái.
export const CV_TEXT_ALIGNS = Object.freeze(['left', 'center', 'right', 'justify'])

export const CV_FONT_STACKS = Object.freeze({
  Inter: '"Inter", "Be Vietnam Pro", sans-serif',
  Roboto: '"Roboto", "Inter", sans-serif',
  'Be Vietnam Pro': '"Be Vietnam Pro", "Inter", sans-serif',
  Lora: '"Lora", Georgia, serif',
})

export { BASIC_EDITOR_SECTION_KEYS }

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function getAllIds(content) {
  return new Set(content.sections.flatMap((section) => [
    section.instance_id,
    ...(Array.isArray(section.items) ? section.items : []).map((item) => item.item_id),
  ]))
}

function nextId(content, prefix) {
  const knownIds = getAllIds(content)
  let number = 1
  while (knownIds.has(`${prefix}_${number}`)) number += 1
  return `${prefix}_${number}`
}

function defaultItem(content, sectionKey) {
  const item_id = nextId(content, `${sectionKey}_item`)
  if (sectionKey === 'experience') return { item_id, role: '', company: '', start_date: null, end_date: null, description: richText('') }
  if (sectionKey === 'education') return { item_id, degree: '', institution: '', start_date: null, end_date: null, description: richText('') }
  if (sectionKey === 'skills') return { item_id, name: '', level: '' }
  if (sectionKey === 'projects') return { item_id, name: '', role: '', description: richText('') }
  if (sectionKey === 'certifications') return { item_id, name: '', issuer: '', description: richText('') }
  if (sectionKey === 'portfolio') return { item_id, name: '', value: '', description: richText('') }
  if (sectionKey === 'publications') return { item_id, title: '', organization: '', value: '', description: richText('') }
  return { item_id, name: '', value: '', description: richText('') }
}

function newSection(content, sectionKey) {
  const definition = getSectionDefinition(sectionKey)
  return {
    instance_id: nextId(content, sectionKey),
    section_key: sectionKey,
    title: getSectionDisplayName(sectionKey, content.locale),
    enabled: true,
    items: definition.initialItem === false ? [] : [defaultItem(content, sectionKey)],
  }
}

export function getCvFontStack(fontFamily) {
  return CV_FONT_STACKS[fontFamily] || CV_FONT_STACKS.Inter
}

export function changeContentLocale(content, locale) {
  const next = clone(content)
  next.locale = locale
  next.sections = next.sections.map((section) => ({
    ...section,
    title: getSectionDisplayName(section.section_key, locale),
  }))
  return next
}

function sectionByKey(content, key) {
  return content.sections.find((section) => section.section_key === key)
}

function sectionById(content, instanceId) {
  return content.sections.find((section) => section.instance_id === instanceId)
}

function ensureSectionAssignment(layout, section) {
  const regions = layout.regions || []
  if (!regions.length || regions.some((region) => (region.section_instance_ids || []).includes(section.instance_id))) return
  const definition = getSectionDefinition(section.section_key)
  const target = [definition?.preferredRegion, ...(definition?.fallbackRegions || [])]
    .map((regionId) => regions.find((region) => region.id === regionId))
    .find(Boolean) || regions[0]
  target.section_instance_ids ||= []
  if (definition?.insertAtStart) target.section_instance_ids.unshift(section.instance_id)
  else target.section_instance_ids.push(section.instance_id)
}

function reorder(array, index, direction) {
  const target = index + direction
  if (index < 0 || target < 0 || target >= array.length) return array
  const next = [...array]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

export function richText(value) {
  return { format: 'rich_text_v1', content: value ? [{ type: 'paragraph', text: value }] : [] }
}

export function richTextToText(value) {
  if (typeof value === 'string') return value
  if (!value || !Array.isArray(value.content)) return ''
  return value.content.map((block) => block.text || '').join('\n')
}

export function ensureBasicEditorDocument(document) {
  const next = clone(document)
  for (const sectionKey of BASIC_EDITOR_SECTION_KEYS) {
    if (!sectionByKey(next.content_json, sectionKey)) {
      const section = newSection(next.content_json, sectionKey)
      next.content_json.sections.push(section)
      ensureSectionAssignment(next.layout_json, section)
    }
  }
  return next
}

export function getSection(content, sectionKey) {
  return sectionByKey(content, sectionKey)
}

export function getOrderedSections(document) {
  const sectionsById = new Map(document.content_json.sections.map((section) => [section.instance_id, section]))
  const seen = new Set()
  const ordered = (document.layout_json.regions || []).flatMap((region) => (region.section_instance_ids || []).flatMap((instanceId) => {
    const section = sectionsById.get(instanceId)
    if (!section) return []
    seen.add(instanceId)
    return [{ section, regionId: region.id }]
  }))
  return [...ordered, ...document.content_json.sections.filter((section) => !seen.has(section.instance_id)).map((section) => ({ section, regionId: null }))]
}

export function availableSectionKeys(content) {
  return Object.values(SECTION_REGISTRY)
    // Nameplate and contact are system markers. Avatar is personal-info backed
    // too, but it must remain available so a candidate can add an image block.
    // Standard sections expose repeatable entries inside one section. Only the
    // custom section may be added more than once from the editor toolbox.
    .filter((definition) => !['nameplate', 'contact'].includes(definition.key) && !definition.positionBacked && (definition.key === 'custom' || !sectionByKey(content, definition.key)))
    .map((definition) => definition.key)
}

export function addSection(document, sectionKey) {
  const definition = getSectionDefinition(sectionKey)
  if (!definition) return document
  const next = clone(document)
  if (!definition.allowMultiple && sectionByKey(next.content_json, sectionKey)) return next
  const section = newSection(next.content_json, sectionKey)
  next.content_json.sections.push(section)
  ensureSectionAssignment(next.layout_json, section)
  return next
}

export function removeSection(document, instanceId) {
  const current = sectionById(document.content_json, instanceId)
  if (current && getSectionDefinition(current.section_key)?.deletable === false) return document
  const next = clone(document)
  next.content_json.sections = next.content_json.sections.filter((section) => section.instance_id !== instanceId)
  next.layout_json.regions.forEach((region) => {
    region.section_instance_ids = (region.section_instance_ids || []).filter((sectionId) => sectionId !== instanceId)
  })
  return next
}

export function setSectionEnabled(document, instanceId, enabled) {
  const next = clone(document)
  const section = sectionById(next.content_json, instanceId)
  if (!section) return next
  section.enabled = enabled
  if (enabled && section.items.length === 0 && getSectionDefinition(section.section_key)?.requiresItems) {
    section.items.push(defaultItem(next.content_json, section.section_key))
  }
  return next
}

export function renameSection(document, instanceId, title) {
  const next = clone(document)
  const section = sectionById(next.content_json, instanceId)
  if (section) section.title = title
  return next
}

export function moveSection(document, instanceId, direction) {
  const next = clone(document)
  const region = next.layout_json.regions.find((candidate) => (candidate.section_instance_ids || []).includes(instanceId))
  if (region) region.section_instance_ids = reorder(region.section_instance_ids, region.section_instance_ids.indexOf(instanceId), direction)
  return next
}

export function updatePersonalInfo(content, patch) {
  const next = clone(content)
  next.personal_info = { ...next.personal_info, ...patch }
  return next
}

export function updateInlineTextStyle(content, styleId, marks) {
  const next = clone(content)
  const styles = { ...(next.inline_text_styles || {}) }
  const normalized = Object.fromEntries(Object.entries(marks || {}).filter(([, value]) => value !== false && value != null))
  if (Object.keys(normalized).length) styles[styleId] = normalized
  else delete styles[styleId]
  next.inline_text_styles = styles
  return next
}

export function updateSummary(content, value) {
  const next = clone(content)
  const section = sectionByKey(next, 'summary')
  if (section) section.items[0] = { ...section.items[0], value }
  return next
}

export function addItem(content, instanceId) {
  const next = clone(content)
  const section = sectionById(next, instanceId)
  if (section) section.items.push(defaultItem(next, section.section_key))
  return next
}

export function updateItem(content, instanceId, itemId, patch) {
  const next = clone(content)
  const section = sectionById(next, instanceId)
  if (section) section.items = section.items.map((item) => item.item_id === itemId ? { ...item, ...patch } : item)
  return next
}

export function removeItem(content, instanceId, itemId) {
  const next = clone(content)
  const section = sectionById(next, instanceId)
  if (!section) return next
  section.items = section.items.filter((item) => item.item_id !== itemId)
  if (section.items.length === 0 && getSectionDefinition(section.section_key)?.requiresItems) section.enabled = false
  return next
}

export function updateStyle(style, patch) {
  return { ...clone(style), ...patch }
}
