import { addSection, removeSection } from './document'

const isFilled = (value) => value !== null && value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0)
const findSection = (document) => document.content_json.sections.find((section) => section.section_key === 'position_details')

export function applyPositionDetails(document, skeleton) {
  const current = findSection(document)
  if (!skeleton) return current ? removeSection(document, current.instance_id) : document
  const values = Object.fromEntries((current?.items || []).filter((item) => isFilled(item.value)).map((item) => [item.field_key, item.value]))
  const next = current ? structuredClone(document) : addSection(document, 'position_details')
  const section = findSection(next)
  section.title = skeleton.title
  section.items = skeleton.items.map((item) => (item.field_key in values ? { ...item, value: values[item.field_key] } : item))
  return next
}

export function formatPositionValue(item) {
  if (Array.isArray(item.value)) return item.value.join(', ')
  return isFilled(item.value) ? String(item.value) : ''
}
