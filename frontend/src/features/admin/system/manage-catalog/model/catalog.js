import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'

export const PAGE_SIZE = 50
const UNDO_DURATION = 15000

// Tham số URL của danh sách kỹ năng (`q` là ô tìm kiếm).
export const SKILL_FILTER_KEYS = ['q', 'group', 'source', 'status', 'cleanup', 'ordering']

// Chip của dải "Cần dọn": khóa → (tham số API, nhãn, số đếm trong summary).
export const CLEANUP_FILTERS = {
  ungrouped: { params: { ungrouped: true }, label: (count) => m.admin_catalog_cleanup_ungrouped({ count }) },
  duplicates: { params: { duplicates: true }, label: (count) => m.admin_catalog_cleanup_duplicates({ count }) },
}

export const SOURCE_LABELS = {
  seed: () => m.admin_catalog_source_seed(),
  import: () => m.admin_catalog_source_import(),
  employer: () => m.admin_catalog_source_employer(),
  admin: () => m.admin_catalog_source_admin(),
}

export const STATUS_OPTIONS = [
  { value: 'active', label: m.admin_catalog_status_active() },
  { value: 'hidden', label: m.admin_catalog_status_hidden() },
  { value: 'all', label: m.admin_catalog_status_all() },
]

// Backend chỉ có ba kiểu sắp xếp một chiều (tên A→Z, mới thêm, dùng nhiều): cột bảng → giá trị API.
const SKILL_ORDERINGS = { name: 'name', '-created_at': 'recent', '-usage': 'usage' }
export const DEFAULT_SKILL_ORDERING = 'name'

/** Chiều sắp xếp kế tiếp của tiêu đề cột, bỏ qua chiều backend không hỗ trợ. */
export function skillOrdering(next) {
  if (SKILL_ORDERINGS[next]) return next
  return SKILL_ORDERINGS[`-${next}`] ? `-${next}` : ''
}

export function skillListParams(filters, page) {
  const status = filters.status || 'active'
  const params = { page, page_size: PAGE_SIZE, ordering: SKILL_ORDERINGS[filters.ordering] ?? SKILL_ORDERINGS.name }
  if (filters.q) params.search = filters.q
  if (filters.group) params.group = filters.group
  if (filters.source) params.source = filters.source
  if (status !== 'all') params.is_active = status === 'active'
  return { ...params, ...CLEANUP_FILTERS[filters.cleanup]?.params }
}

export function usageText(usage) {
  return m.admin_catalog_usage_detail({
    jobs: formatNumber(usage.jobs),
    cvs: formatNumber(usage.cvs),
    candidates: formatNumber(usage.candidates),
  })
}

export function emptyText(filters) {
  if (filters.cleanup === 'ungrouped') return m.admin_catalog_empty_ungrouped()
  if (filters.cleanup === 'duplicates') return m.admin_catalog_empty_duplicates()
  if (filters.q) return m.admin_catalog_empty_search({ query: filters.q })
  return m.admin_catalog_empty()
}

export function groupOptions(groups) {
  return groups
    .filter((group) => group.is_active)
    .map((group) => ({ value: group.id, label: group.name }))
}

/** Thao tác đổi được ngay (ẩn/hiện, gán nhóm) áp dụng luôn, kèm nút Hoàn tác 15 giây. */
export function notifyWithUndo(text, undo) {
  toast(text, { duration: UNDO_DURATION, action: { label: m.admin_catalog_undo(), onClick: undo } })
}

export const BENEFIT_CATEGORIES = [
  { value: 'allowance', label: m.admin_catalog_benefit_allowance() },
  { value: 'equipment', label: m.admin_catalog_benefit_equipment() },
  { value: 'welfare', label: m.admin_catalog_benefit_welfare() },
  { value: 'other', label: m.admin_catalog_benefit_other() },
]

// Cấu hình từng danh mục nhỏ: trường phụ khi thêm/sửa, cách hiển thị lượt dùng, có sắp thứ tự không, tên file Excel.
export const LOOKUPS = {
  benefits: {
    title: () => m.admin_catalog_tab_benefits(),
    file: 'phuc-loi',
    extra: 'category',
    reorder: true,
    placeholder: () => m.admin_catalog_benefit_new(),
    usage: (row) => m.admin_catalog_usage_benefit({ jobs: formatNumber(row.job_count), companies: formatNumber(row.company_count) }),
  },
  industries: {
    title: () => m.admin_catalog_tab_industries(),
    file: 'linh-vuc-cong-ty',
    placeholder: () => m.admin_catalog_industry_new(),
    usage: (row) => m.admin_catalog_usage_companies({ count: formatNumber(row.company_count) }),
  },
  languages: {
    title: () => m.admin_catalog_tab_languages(),
    file: 'ngon-ngu',
    extra: 'code',
    placeholder: () => m.admin_catalog_language_new(),
    usage: (row) => m.admin_catalog_category_jobs({ count: formatNumber(row.job_count) }),
  },
}
