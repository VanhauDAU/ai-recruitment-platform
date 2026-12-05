import { m } from '@/shared/config/i18n'

export const TEMPLATE_STATUSES = {
  published: { tone: 'success', label: m.admin_cv_status_published },
  draft: { tone: 'warning', label: m.admin_cv_status_draft },
  archived: { tone: 'neutral', label: m.admin_cv_status_archived },
}

export const VERSION_STATUSES = {
  draft: { tone: 'warning', label: m.admin_cv_version_draft },
  published: { tone: 'success', label: m.admin_cv_version_published },
  retired: { tone: 'neutral', label: m.admin_cv_version_retired },
}

export const draftVersion = (template) => (template?.versions || []).find((version) => version.version_status === 'draft')
export const publishedVersion = (template) => (template?.versions || []).find((version) => version.id === template.current_published_version_id)

export const currentRendererKey = (template) => (draftVersion(template) || publishedVersion(template))?.renderer_key

export function replaceVersion(template, version) {
  if (!template || !version) return template
  const exists = template.versions.some((item) => item.id === version.id)
  return { ...template, versions: exists ? template.versions.map((item) => (item.id === version.id ? version : item)) : [version, ...template.versions] }
}

export const SECTION_STATES = [
  { value: 'required', label: m.admin_cv_section_required, flags: { is_required: true, is_default_enabled: true } },
  { value: 'on', label: m.admin_cv_section_on, flags: { is_required: false, is_default_enabled: true } },
  { value: 'off', label: m.admin_cv_section_off, flags: { is_required: false, is_default_enabled: false } },
]
export const sectionState = (row) => (row.is_required ? 'required' : row.is_default_enabled ? 'on' : 'off')
export const sectionFlags = (state) => SECTION_STATES.find((item) => item.value === state).flags

export function resizablePair(contract) {
  if (!contract?.resize) return null
  const rows = Object.groupBy(contract.regions, (region) => region.row)
  return Object.values(rows).find((row) => row.length === 2) || null
}

export const templateNameRules = (requiredMessage) => ({
  required: requiredMessage,
  validate: (value) => Boolean(value?.trim()) || requiredMessage,
  maxLength: { value: 255, message: m.admin_cv_max_length({ count: 255 }) },
})

export const failingChecks = (checklist) => (checklist?.items || []).filter((item) => !item.ok)
