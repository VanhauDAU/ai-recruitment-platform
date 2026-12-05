import { m } from '@/shared/config/i18n'

const SEGMENT_FILTER_KEYS = ['next_action', 'company_state', 'status']

export const RECRUITER_SEGMENTS = [
  {
    key: 'all',
    label: m.admin_segment_all(),
    filters: {},
    count: (summary) => summary.totals?.total,
  },
  {
    key: 'admin_queue',
    label: m.admin_segment_queue(),
    tone: 'warning',
    filters: { next_action: 'admin_queue', ordering: 'next_action' },
    count: (summary) => summary.next_actions?.admin_queue,
  },
  {
    key: 'overdue',
    label: m.admin_segment_overdue(),
    tone: 'critical',
    filters: { next_action: 'verification_overdue', ordering: 'next_action' },
    count: (summary) => summary.next_actions?.verification_overdue,
  },
  {
    key: 'resubmission',
    label: m.admin_segment_resubmission(),
    filters: { next_action: 'awaiting_resubmission' },
    count: (summary) => summary.next_actions?.awaiting_resubmission,
  },
  {
    key: 'companyless',
    label: m.admin_segment_companyless(),
    filters: { company_state: 'missing' },
    count: (summary) => summary.companyless,
  },
  {
    key: 'restricted',
    label: m.admin_segment_restricted(),
    filters: { status: 'inactive,banned' },
    count: (summary) => summary.totals?.restricted,
  },
]

export function activeRecruiterSegment(filters) {
  return RECRUITER_SEGMENTS.find((segment) => SEGMENT_FILTER_KEYS.every(
    (key) => (filters[key] || '') === (segment.filters[key] || ''),
  ))?.key || ''
}

export function applyRecruiterSegment(filters, segmentKey) {
  const segment = RECRUITER_SEGMENTS.find((item) => item.key === segmentKey)
  if (!segment) return filters
  const cleared = Object.fromEntries(SEGMENT_FILTER_KEYS.map((key) => [key, '']))
  const leavingQueueOrder = filters.ordering === 'next_action' && !segment.filters.ordering
  return {
    ...filters,
    ...cleared,
    ...(leavingQueueOrder ? { ordering: '' } : {}),
    ...segment.filters,
  }
}
