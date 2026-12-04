import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'

export const CONTENT_STATUS = {
  published: { tone: 'success', label: m.employer_company_content_status_published() },
  pending: { tone: 'progress', label: m.employer_company_content_status_pending() },
  changes_requested: { tone: 'warning', label: m.employer_company_content_status_changes_requested() },
  empty: { tone: 'neutral', label: m.employer_company_content_status_empty() },
}

const COMPLETENESS_CARD = { logo: 'hero', cover: 'hero', headline: 'hero' }

export const contentCardId = (card) => `company-content-${card}`
export const completenessCardId = (itemKey) => contentCardId(COMPLETENESS_CARD[itemKey] || itemKey)

export function contentValue(contentForm, key) {
  const pending = contentForm?.pending
  return pending && Object.hasOwn(pending, key) ? pending[key] : contentForm?.published?.[key]
}

export const isDirectPublish = (contentForm) => contentForm?.review_mode === 'direct'

export function cardStatus(page, card) {
  const form = page.content_form
  return { status: form.section_status?.[card], reviewNote: form.request?.review_note, direct: isDirectPublish(form) }
}

export function changedFields(next, initial) {
  return Object.fromEntries(
    Object.entries(next).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(initial[key])),
  )
}

export function contentFieldErrors(data, path = []) {
  if (path.length === 0 && data?.changes && typeof data.changes === 'object') {
    const { changes, ...rest } = data
    return [...contentFieldErrors(changes), ...contentFieldErrors(rest)]
  }
  if (typeof data === 'string') return [{ name: path, errors: [data] }]
  if (Array.isArray(data)) {
    if (data.every((item) => typeof item === 'string')) return data.length ? [{ name: path, errors: data }] : []
    return data.flatMap((item, index) => contentFieldErrors(item, [...path, index]))
  }
  if (data && typeof data === 'object') {
    return Object.entries(data)
      .filter(([key]) => path.length > 0 || key !== 'code')
      .flatMap(([key, value]) => contentFieldErrors(value, [...path, key]))
  }
  return []
}

export function contentSubmitOutcome(error) {
  if (error?.mediaFailed) {
    return { kind: 'media', message: m.employer_company_content_media_failed() }
  }
  const { status, data } = error?.response || {}
  if (status === 409 && data?.code === 'COMPANY_UPDATE_IN_REVIEW') {
    return { kind: 'in_review', message: data.detail || m.employer_company_content_in_review() }
  }
  if (status === 403) {
    return { kind: 'forbidden', message: getApiErrorMessage(error, m.employer_company_content_forbidden()) }
  }
  if (status === 400) return { kind: 'invalid', fields: contentFieldErrors(data) }
  return { kind: 'failed', message: getApiErrorMessage(error, m.employer_company_content_save_failed()) }
}
