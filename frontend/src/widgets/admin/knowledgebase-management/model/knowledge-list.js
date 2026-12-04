export const KNOWLEDGE_FILTER_KEYS = ['q', 'category', 'type', 'lifecycle', 'revision_status', 'review_due', 'published', 'ordering']

const KNOWLEDGE_VIEWS = {
  all: {},
  published: { published: 'true' },
  drafts: { revision_status: 'DRAFT' },
  overdue: { review_due: 'overdue' },
}
const VIEW_KEYS = ['published', 'revision_status', 'review_due']

export function knowledgeSummaryParams(params) {
  const { ordering: _ordering, page: _page, ...filters } = params
  return Object.fromEntries(Object.entries(filters).filter(([key]) => !VIEW_KEYS.includes(key)))
}

export function activeKnowledgeView(params) {
  return Object.entries(KNOWLEDGE_VIEWS).find(([, filters]) => VIEW_KEYS.every(
    (key) => (params[key] || '') === (filters[key] || ''),
  ))?.[0] || ''
}

export function knowledgeViewPatch(view) {
  return { ...Object.fromEntries(VIEW_KEYS.map((key) => [key, ''])), ...KNOWLEDGE_VIEWS[view] }
}

export function isReviewOverdue(due, now = Date.now()) {
  return Boolean(due) && new Date(due).getTime() < now
}
