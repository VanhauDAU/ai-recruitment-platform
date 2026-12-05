import { m, getLocale } from '@/shared/config/i18n'
export const AI_JOB_MODES = new Set(['ai_brief', 'jd_text'])
export const GENERATION_PHASE_ORDER = ['queued', 'preparing_context', 'generating', 'validating']
const TERMINAL_GENERATION_STATUSES = new Set(['completed', 'failed', 'cancelled'])

const PHASE_COPY = {
  queued: m.employer_job_ai_phase_queued,
  preparing_context: m.employer_job_ai_phase_preparing,
  generating: m.employer_job_ai_phase_generating,
  validating: m.employer_job_ai_phase_validating,
  completed: m.employer_job_ai_phase_completed,
  failed: m.employer_job_ai_title_failed,
  cancelled: m.employer_job_ai_title_cancelled,
}

const WARNING_COPY = {
  benefits_without_source_removed: m.employer_job_ai_warning_benefits_removed,
  invalid_employment_type_removed: m.employer_job_ai_warning_employment_type_removed,
  invalid_experience_years_removed: m.employer_job_ai_warning_experience_removed,
  invalid_position_level_removed: m.employer_job_ai_warning_position_level_removed,
  invalid_education_level_removed: m.employer_job_ai_warning_education_removed,
  unresolved_taxonomy_suggestions: m.employer_job_ai_warning_unresolved_taxonomy,
}

const GENERATION_ERROR_COPY = {
  queue_timeout: m.employer_job_ai_error_queue_timeout,
  stale_lease_expired: m.employer_job_ai_error_stale_lease,
  generation_timeout: m.employer_job_ai_error_generation_timeout,
  provider_timeout: m.employer_job_ai_error_provider_timeout,
  rate_limited: m.employer_job_ai_error_rate_limited,
  content_blocked: m.employer_job_ai_error_content_blocked,
  invalid_ai_schema: m.employer_job_ai_error_invalid_schema,
}

export function getGenerationWarningCopy(warning) {
  return (WARNING_COPY[warning] || m.employer_job_ai_warning_fallback)()
}

export function getGenerationErrorCopy(errorCode) {
  return (GENERATION_ERROR_COPY[errorCode] || m.employer_job_ai_error_fallback)()
}

export function getGenerationContextSubject(mode, draft) {
  if (mode === 'ai_brief') {
    const position = String(draft?.position || '').trim()
    return position || m.employer_job_ai_context_default()
  }
  const sourceLength = String(draft?.source_text || '').trim().length
  if (sourceLength > 0) return m.employer_job_ai_context_jd_summary({ count: sourceLength })
  return m.employer_job_ai_context_default()
}

export function getGenerationPhaseCopy(phase, status) {
  return (PHASE_COPY[phase] || PHASE_COPY[status] || m.employer_job_ai_phase_fallback)()
}

export function getGenerationStepIndex(phase, status) {
  if (status === 'completed' || phase === 'completed') return GENERATION_PHASE_ORDER.length
  const index = GENERATION_PHASE_ORDER.indexOf(phase)
  if (index >= 0) return index
  if (status === 'processing') return 2
  return 0
}

export function isGenerationActive(generation) {
  return Boolean(generation?.status) && !TERMINAL_GENERATION_STATUSES.has(generation.status)
}

export function countDraftLines(value) {
  return String(value || '')
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)
    .length
}

export function linesToItems(value) {
  return String(value || '')
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 10)
}

export function getGenerationListFieldError(value) {
  const lines = linesToItems(value)
  const rawLines = String(value || '').split('\n').map((item) => item.trim()).filter(Boolean)
  if (rawLines.length > 10) return m.employer_job_ai_list_too_many()
  if (lines.some((item) => item.length > 120)) return m.employer_job_ai_list_item_too_long()
  return ''
}

function createGenerationIdempotencyKey() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  return `job-ai-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

export function buildGenerationPayload(mode, draft) {
  const common = {
    mode,
    idempotency_key: createGenerationIdempotencyKey(),
    locale: getLocale() === 'en' ? 'en-US' : 'vi-VN',
  }

  if (mode === 'jd_text') {
    return { ...common, source_text: String(draft?.source_text || '').trim() }
  }

  const brief = {
    position: String(draft?.position || '').trim(),
    responsibilities: linesToItems(draft?.responsibilities),
    requirements: linesToItems(draft?.requirements),
    preferred_skills: linesToItems(draft?.preferred_skills),
    benefits: linesToItems(draft?.benefits),
    notes: String(draft?.notes || '').trim(),
  }
  if (draft?.position_level) brief.position_level = draft.position_level
  if (draft?.employment_type) brief.employment_type = draft.employment_type
  if (draft?.work_types?.length) brief.work_types = draft.work_types

  return { ...common, brief }
}
