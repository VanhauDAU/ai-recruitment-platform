import { applicationKeys, RECRUITER_APPLICATION_STATUS_LABELS } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'

// `comments` là tên cũ của `reviews`, vẫn nhận từ link đã gửi.
export const DRAWER_TABS = ['info', 'ai', 'history', 'reviews', 'comments', 'interviews']

// Ô trạng thái: 6 ô như các danh sách khác; "Đã kết thúc" gộp nhận việc, không phù hợp, đã rút.
export const STATUS_TILES = [
  { key: 'all', value: '', label: m.employer_workspace_app_tile_all() },
  { key: 'submitted', value: 'submitted', label: m.employer_workspace_app_tile_new() },
  { key: 'viewed', value: 'viewed', label: m.employer_workspace_app_tile_viewed() },
  { key: 'shortlisted', value: 'shortlisted', label: m.employer_workspace_app_tile_shortlisted() },
  { key: 'interviewed', value: 'interviewed', label: m.employer_workspace_app_tile_interviewed() },
  { key: 'closed', value: 'closed', label: m.employer_workspace_app_tile_closed() },
]

// Thứ tự hồ sơ của API (`newest` mặc định, `oldest`, `name`, `ai_match`) ↔ trạng thái sắp
// xếp theo cột của DataTable. Cột ngày đổi qua lại mới ↔ cũ; cột tên chỉ tăng, cột phù hợp
// chỉ giảm (API không có chiều ngược lại), bấm lần nữa về mặc định.
const TABLE_ORDERING = { oldest: 'applied_at', name: 'candidate', ai_match: '-ai_match' }

export function tableOrdering(apiOrdering) {
  return TABLE_ORDERING[apiOrdering] || '-applied_at'
}

/** Ô "Sắp xếp" khi không có tiêu đề cột để bấm (điện thoại, Kanban); `ai_match` chỉ khi bật xếp hạng AI. */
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
  // Bỏ sắp xếp ngày (đang mới nhất) thì chuyển sang cũ nhất, để cột ngày luôn bấm được.
  if (next === '' && current === '-applied_at') return 'oldest'
  return ''
}

// Bộ lọc mà tab CV ứng tuyển của chiến dịch cũng có; "Đã kết thúc" (`closed`) chỉ trang này có.
const CAMPAIGN_TAB_FILTERS = ['job', 'status', 'scope', 'q', 'ordering']

/**
 * Nút quay lại khi trang hồ sơ mở từ một chiến dịch hoặc một tin (`?campaign=` / `?job=`); mở
 * từ menu thì là hộp thư gốc, không có nút quay lại. Chiến dịch là phạm vi ngoài (`job` khi đó
 * là bộ lọc trong chiến dịch) nên thắng, và tab CV của chiến dịch nhận lại bộ lọc đang xem.
 */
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

/** NTD còn nhắn tin được với ứng viên (Connect bật, hồ sơ chưa rút/loại, ứng viên chưa bị chặn). */
export function canMessageCandidate(application, connectEnabled) {
  return connectEnabled
    && Boolean(application)
    && !['withdrawn', 'rejected'].includes(application.status)
    && !application.candidate_blocked
}

/** Tên hiển thị của ứng viên trong một hồ sơ. */
export function candidateNameOf(application) {
  return application?.candidate_name || application?.candidate_email || m.employer_workspace_app_candidate_fallback()
}

/** The decision the recruiter can still undo: its notice has not been delivered. */
export function pendingNoticeOf(history = []) {
  const row = history.find((item) => item.can_undo)
  return row ? { deliver_at: row.candidate_notice.deliver_at } : null
}
