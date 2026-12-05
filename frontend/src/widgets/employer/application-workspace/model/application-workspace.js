import { applicationKeys, RECRUITER_APPLICATION_STATUS_LABELS } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'

export const DRAWER_TABS = ['info', 'ai', 'history', 'reviews', 'comments', 'interviews']

export const STATUS_TILES = [
  { key: 'all', value: '', label: m.employer_workspace_app_tile_all() },
  { key: 'submitted', value: 'submitted', label: m.employer_workspace_app_tile_new() },
  { key: 'viewed', value: 'viewed', label: m.employer_workspace_app_tile_viewed() },
  { key: 'shortlisted', value: 'shortlisted', label: m.employer_workspace_app_tile_shortlisted() },
  { key: 'interviewed', value: 'interviewed', label: m.employer_workspace_app_tile_interviewed() },
  { key: 'closed', value: 'closed', label: m.employer_workspace_app_tile_closed() },
]

const TABLE_ORDERING = { oldest: 'applied_at', name: 'candidate', ai_match: '-ai_match' }

export function tableOrdering(apiOrdering) {
  return TABLE_ORDERING[apiOrdering] || '-applied_at'
}

export function sortOptions(rankingEnabled) {
  return [
    { value: 'newest', label: m.employer_workspace_app_sort_newest() },
    { value: 'oldest', label: m.employer_workspace_app_sort_oldest() },
    { value: 'name', label: m.employer_workspace_app_sort_name() },
    ...(rankingEnabled ? [{ value: 'ai_match', label: m.employer_workspace_app_sort_ai_match() }] : []),
  ]
}

export function apiOrdering(next, current) {
  if (next === 'applied_at') return 'oldest'
  if (next === 'candidate') return 'name'
  if (next === 'ai_match' || next === '-ai_match') return 'ai_match'
  if (next === '' && current === '-applied_at') return 'oldest'
  return ''
}

const CAMPAIGN_TAB_FILTERS = ['job', 'status', 'scope', 'q', 'ordering']

export function scopeBack(filters) {
  const { job, campaign } = filters
  if (campaign) {
    const params = new URLSearchParams({ active_tab: 'apply_cv' })
    CAMPAIGN_TAB_FILTERS.forEach((key) => filters[key] && params.set(key, filters[key]))
    if (!RECRUITER_APPLICATION_STATUS_LABELS[params.get('status')]) params.delete('status')
    return {
      to: employerAppPath(`/chien-dich/${encodeURIComponent(campaign)}?${params}`),
      label: m.employer_workspace_back_to_campaign(),
    }
  }
  if (job) return { to: employerAppPath(`/tin-tuyen-dung/${encodeURIComponent(job)}`), label: m.employer_workspace_back_to_job_detail() }
  return null
}

export const KANBAN_COLUMNS = ['submitted', 'viewed', 'shortlisted', 'interviewed', 'accepted', 'rejected']

const STEPS = [
  ['submitted', 'applied_at'],
  ['viewed', 'viewed_at'],
  ['shortlisted', 'shortlisted_at'],
  ['interviewed', 'interviewed_at'],
  ['accepted', 'accepted_at'],
]

export function statusSteps(application) {
  const status = application?.status
  const currentIndex = STEPS.findIndex(([step]) => step === status)
  const reached = STEPS.findIndex(([step]) => step === application?.furthest_stage)
  return STEPS.map(([step, field], index) => {
    const at = application?.[field] || null
    const passed = at || index < currentIndex || index <= reached
    const state = index === currentIndex ? 'current' : passed ? 'done' : 'todo'
    return { step, at, state }
  })
}

export function findCachedApplication(queryClient, publicId) {
  for (const [, data] of queryClient.getQueriesData({ queryKey: applicationKeys.recruiterLists() })) {
    const pages = data?.pages || [data]
    for (const page of pages) {
      const row = page?.results?.find((item) => item.public_id === publicId)
      if (row) return row
    }
  }
  return null
}

export function documentFromVersion(version) {
  if (!version) return null
  return {
    schema_version: version.schema_version,
    content_json: version.content_json,
    layout_json: version.layout_json,
    style_json: version.style_json,
  }
}

export function canMessageCandidate(application, connectEnabled) {
  return connectEnabled
    && Boolean(application)
    && !['withdrawn', 'rejected'].includes(application.status)
    && !application.candidate_blocked
}

export function candidateNameOf(application) {
  return application?.candidate_name || application?.candidate_email || m.employer_workspace_app_candidate_fallback()
}

export function pendingNoticeOf(history = []) {
  const row = history.find((item) => item.can_undo)
  return row ? { deliver_at: row.candidate_notice.deliver_at } : null
}
