import layouts from './cv-layouts.json'
import { getOrderedItems } from './layout'

export const DEFAULT_LAYOUT_KEY = 'single_column_v1'

export const RENDERER_CONTRACTS = Object.freeze(Object.fromEntries(
  Object.entries(layouts).map(([key, layout]) => [key, Object.freeze({ key, ...layout })]),
))

export function getRendererContract(rendererKey) {
  return RENDERER_CONTRACTS[rendererKey] || RENDERER_CONTRACTS[DEFAULT_LAYOUT_KEY]
}

export function projectDocumentForRenderer({ content_json, layout_json }, rendererKey) {
  const contract = getRendererContract(rendererKey)
  const document = { content_json, layout_json }
  const byId = new Map(content_json.sections.map((section) => [
    section.instance_id,
    { ...section, items: getOrderedItems(document, section) },
  ]))
  const assignedIds = new Set()
  const hiddenIds = new Set(layout_json.hidden_section_instance_ids || [])
  const configuredRegions = new Map((layout_json.regions || []).map((region) => [region.id, region]))
  const regions = contract.regions
    .filter((spec) => configuredRegions.has(spec.id))
    .map((spec) => {
      const region = configuredRegions.get(spec.id)
      const sections = (region.section_instance_ids || [])
        .map((instanceId) => byId.get(instanceId))
        .filter(Boolean)
      sections.forEach((section) => assignedIds.add(section.instance_id))
      return {
        id: spec.id,
        row: region.row ?? spec.row,
        widthPercent: region.width_percent ?? spec.width,
        tone: spec.tone,
        arrange: spec.arrange,
        sections,
      }
    })

  if (regions.length === 0) regions.push({ id: 'main', row: 0, widthPercent: 100, tone: 'plain', arrange: 'stack', sections: [] })
  const unassignedSections = content_json.sections
    .filter((section) => !assignedIds.has(section.instance_id) && !hiddenIds.has(section.instance_id))
    .map((section) => byId.get(section.instance_id))
  regions[0].sections.push(...unassignedSections)
  return { contract, regions }
}
