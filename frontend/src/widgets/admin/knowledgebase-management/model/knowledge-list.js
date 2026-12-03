// Tên query param trên URL; `review_due=overdue` là đích của menu hàng chờ quá hạn rà soát.
export const KNOWLEDGE_FILTER_KEYS = ['q', 'category', 'type', 'lifecycle', 'revision_status', 'review_due', 'published', 'ordering']

// Mỗi ô tổng quan là một bộ lọc; chọn ô này thì bỏ lọc của ô khác.
export const KNOWLEDGE_VIEWS = {
  all: {},
  published: { published: 'true' },
  drafts: { revision_status: 'DRAFT' },
  overdue: { review_due: 'overdue' },
}
const VIEW_KEYS = ['published', 'revision_status', 'review_due']

/** Số đếm theo các bộ lọc khác nhưng không theo bộ lọc của ô, để số trên ô đứng yên khi chọn. */
export function knowledgeSummaryParams(params) {
  const { ordering: _ordering, page: _page, ...filters } = params
  return Object.fromEntries(Object.entries(filters).filter(([key]) => !VIEW_KEYS.includes(key)))
}

/** Ô có bộ lọc khớp đúng bộ lọc hiện tại, hoặc ''. */
export function activeKnowledgeView(params) {
  return Object.entries(KNOWLEDGE_VIEWS).find(([, filters]) => VIEW_KEYS.every(
    (key) => (params[key] || '') === (filters[key] || ''),
  ))?.[0] || ''
}

/** Bản vá chuyển sang một ô: đặt bộ lọc của ô, xóa bộ lọc của các ô khác. */
export function knowledgeViewPatch(view) {
  return { ...Object.fromEntries(VIEW_KEYS.map((key) => [key, ''])), ...KNOWLEDGE_VIEWS[view] }
}

/** Màu kiểu antd của entity knowledgebase → tone của design system. */
export function knowledgeTone(color) {
  return { success: 'success', processing: 'info' }[color] ?? 'neutral'
}

export function isReviewOverdue(due, now = Date.now()) {
  return Boolean(due) && new Date(due).getTime() < now
}
