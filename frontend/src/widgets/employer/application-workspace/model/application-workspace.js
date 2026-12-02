import { applicationKeys } from '@/entities/application/application'
import { getIntlLocale, m } from '@/shared/config/i18n'

export const DRAWER_TABS = ['info', 'ai', 'comments', 'interviews']

// Ô trạng thái: 6 ô như các danh sách khác; "Đã kết thúc" gộp nhận việc, không phù hợp, đã rút.
export const STATUS_TILES = [
  { key: 'all', value: '', label: m.employer_workspace_app_tile_all() },
  { key: 'submitted', value: 'submitted', label: m.employer_workspace_app_tile_new() },
  { key: 'viewed', value: 'viewed', label: m.employer_workspace_app_tile_viewed() },
  { key: 'shortlisted', value: 'shortlisted', label: m.employer_workspace_app_tile_shortlisted() },
  { key: 'interviewed', value: 'interviewed', label: m.employer_workspace_app_tile_interviewed() },
  { key: 'closed', value: 'closed', label: m.employer_workspace_app_tile_closed() },
]

// Cột Kanban theo thứ tự quy trình; hồ sơ ứng viên đã rút không có cột.
export const KANBAN_COLUMNS = ['submitted', 'viewed', 'shortlisted', 'interviewed', 'accepted', 'rejected']

// Các bước hồ sơ đi qua và mốc thời gian ghi nhận bước đó.
const STEPS = [
  ['submitted', 'applied_at'],
  ['viewed', 'viewed_at'],
  ['shortlisted', 'shortlisted_at'],
  ['interviewed', 'interviewed_at'],
  ['accepted', 'accepted_at'],
]

/**
 * Bước của thanh tiến trình: `done` đã qua (có mốc), `current` là trạng thái hiện tại,
 * `todo` chưa tới. Hồ sơ không phù hợp hoặc đã rút dừng ở bước xa nhất đã qua.
 */
export function statusSteps(application) {
  const status = application?.status
  const currentIndex = STEPS.findIndex(([step]) => step === status)
  // Lần nộp cũ chỉ có `furthest_stage` (bước xa nhất đã tới) thay cho từng mốc.
  const reached = STEPS.findIndex(([step]) => step === application?.furthest_stage)
  return STEPS.map(([step, field], index) => {
    const at = application?.[field] || null
    const passed = at || index < currentIndex || index <= reached
    const state = index === currentIndex ? 'current' : passed ? 'done' : 'todo'
    return { step, at, state }
  })
}

/** A recruiter row of `publicId` from any cached list page or Kanban column. */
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

export function formatApplicationDate(value, withTime = false) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(getIntlLocale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

export function initialsOf(name) {
  const words = (name || '').trim().split(/\s+/).filter(Boolean)
  return words.slice(-2).map((word) => word[0]).join('').toLocaleUpperCase('vi-VN') || 'UV'
}

/** The decision the recruiter can still undo: its notice has not been delivered. */
export function pendingNoticeOf(history = []) {
  const row = history.find((item) => item.can_undo)
  return row ? { deliver_at: row.candidate_notice.deliver_at } : null
}
