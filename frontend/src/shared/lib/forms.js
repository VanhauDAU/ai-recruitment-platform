import { useForm } from 'react-hook-form'

export function useAppForm(options = {}) {
  return useForm({ mode: 'onTouched', reValidateMode: 'onChange', shouldUnregister: false, ...options })
}

function firstMessage(value) {
  if (Array.isArray(value)) return firstMessage(value[0])
  if (value && typeof value === 'object') return firstMessage(Object.values(value)[0])
  return value ? String(value) : ''
}

export function applyServerErrors(form, error, { fields, aliases = {}, prefix = '' } = {}) {
  const data = error?.response?.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return []
  const applied = []
  const visit = (value, path) => {
    const isLeaf = Array.isArray(value) && value.every((item) => typeof item !== 'object')
    if (isLeaf || typeof value === 'string') {
      const name = aliases[path] ?? path
      if (fields && !fields.includes(name)) return
      form.setError(name, { type: 'server', message: firstMessage(value) }, { shouldFocus: applied.length === 0 })
      applied.push(name)
      return
    }
    if (Array.isArray(value)) value.forEach((item, index) => item && visit(item, `${path}.${index}`))
    else if (value && typeof value === 'object') Object.entries(value).forEach(([key, child]) => visit(child, `${path}.${key}`))
  }
  Object.entries(data).forEach(([key, value]) => {
    if ((key === 'detail' && !Array.isArray(value)) || key === 'non_field_errors' || key === 'code') return
    visit(value, prefix ? `${prefix}.${key}` : key)
  })
  return applied
}
