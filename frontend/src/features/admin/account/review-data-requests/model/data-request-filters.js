import { m } from '@/shared/config/i18n'
import dayjs from '@/shared/lib/dayjs'

export const PAGE_SIZE = 20
export const DEFAULT_STATUS = 'pending'
export const SLA_HOURS = 72
export const DUE_SOON_HOURS = 48

export const FILTER_KEYS = [
  'status',
  'kind',
  'role',
  'sla',
  'export_active',
  'q',
  'created_from',
  'created_to',
  'ordering',
  'page',
]

export function defaultOrderingFor({ status, sla }) {
  return status === DEFAULT_STATUS || Boolean(sla) ? 'created_at' : '-created_at'
}

export function statusOptions() {
  return [
    { value: 'pending', label: m.admin_privacy_status_pending() },
    { value: 'completed', label: m.admin_privacy_status_completed() },
    { value: 'rejected', label: m.admin_privacy_status_rejected() },
    { value: 'cancelled', label: m.admin_privacy_status_cancelled() },
    { value: 'all', label: m.admin_privacy_status_all() },
  ]
}

export function kindOptions() {
  return [
    { value: '', label: m.admin_privacy_kind_all() },
    { value: 'erasure', label: m.admin_privacy_kind_erasure() },
    { value: 'export', label: m.admin_privacy_kind_export() },
  ]
}

export function roleOptions() {
  return [
    { value: '', label: m.admin_privacy_role_all() },
    { value: 'candidate', label: m.admin_privacy_role_candidate() },
    { value: 'employer', label: m.admin_privacy_role_employer() },
  ]
}

export function slaOptions() {
  return [
    { value: '', label: m.admin_privacy_sla_all() },
    { value: 'overdue', label: m.admin_privacy_sla_overdue() },
    { value: 'due_soon', label: m.admin_privacy_sla_due_soon() },
    { value: 'within_sla', label: m.admin_privacy_sla_within() },
  ]
}

export function orderingOptions() {
  return [
    { value: 'created_at', label: m.admin_privacy_order_oldest() },
    { value: '-created_at', label: m.admin_privacy_order_newest() },
    { value: '-handled_at', label: m.admin_privacy_order_handled() },
    { value: 'account_email', label: m.admin_privacy_order_account() },
  ]
}

export function parseQueueFilters(searchParams) {
  const status = searchParams.get('status') || DEFAULT_STATUS
  const kind = searchParams.get('kind') || ''
  const role = searchParams.get('role') || ''
  const sla = searchParams.get('sla') || ''
  const exportActive = searchParams.get('export_active') === 'true'
  const q = searchParams.get('q') || ''
  const createdFrom = searchParams.get('created_from') || ''
  const createdTo = searchParams.get('created_to') || ''
  const defaultOrdering = defaultOrderingFor({ status, sla })
  const ordering = searchParams.get('ordering') || defaultOrdering
  const rawPage = Number(searchParams.get('page') || 1)
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1
  return {
    status,
    kind,
    role,
    sla,
    exportActive,
    q,
    createdFrom,
    createdTo,
    ordering,
    defaultOrdering,
    page,
  }
}

export function buildQueryParams(filters) {
  return {
    ...(filters.status !== 'all' && { status: filters.status }),
    ...(filters.kind && { kind: filters.kind }),
    ...(filters.role && { role: filters.role }),
    ...(filters.sla && { sla: filters.sla }),
    ...(filters.exportActive && { export_active: 'true' }),
    ...(filters.q && { q: filters.q }),
    ...(filters.createdFrom && { created_from: filters.createdFrom }),
    ...(filters.createdTo && { created_to: filters.createdTo }),
    ...(filters.ordering !== filters.defaultOrdering && { ordering: filters.ordering }),
    page: filters.page,
  }
}

export function activeTileKey(filters) {
  if (filters.exportActive) return ''
  if (filters.sla === 'overdue' && filters.status === 'pending') return 'overdue'
  if (filters.sla) return ''
  if (filters.status === 'all') return 'all'
  if (['pending', 'completed', 'rejected'].includes(filters.status)) return filters.status
  return ''
}

export function activeQuickChipKey(filters) {
  if (filters.sla === 'due_soon' && filters.status === 'pending') return 'due_soon'
  if (filters.exportActive && filters.status === 'completed') return 'export_active'
  if (filters.status === 'cancelled' && !filters.sla && !filters.exportActive) return 'cancelled'
  return ''
}

export function hasNonDefaultFilters(filters) {
  return Boolean(
    filters.status !== DEFAULT_STATUS
    || filters.kind
    || filters.role
    || filters.sla
    || filters.exportActive
    || filters.q
    || filters.createdFrom
    || filters.createdTo
    || filters.ordering !== filters.defaultOrdering,
  )
}

export function formatDurationCompact(hours) {
  const safeHours = Math.max(0, hours)
  if (safeHours < 1) return m.common_elapsed_under_hour()
  if (safeHours < 24) return m.common_elapsed_hours({ count: Math.floor(safeHours) })
  return m.common_elapsed_days({ count: Math.floor(safeHours / 24) })
}

export function computeSlaState(row, now = Date.now()) {
  const createdMs = new Date(row.created_at).getTime()
  const deadlineMs = row.sla_deadline_at
    ? new Date(row.sla_deadline_at).getTime()
    : createdMs + SLA_HOURS * 36e5

  if (row.status === 'pending') {
    const elapsedHours = Math.max(0, (now - createdMs) / 36e5)
    const remainingHours = (deadlineMs - now) / 36e5
    const percent = Math.min(100, Math.round((elapsedHours / SLA_HOURS) * 100))
    const overdue = remainingHours < 0
    const dueSoon = !overdue && elapsedHours >= DUE_SOON_HOURS
    const tone = overdue ? 'red' : dueSoon ? 'amber' : 'emerald'
    return {
      state: overdue ? 'overdue' : dueSoon ? 'due_soon' : 'within_sla',
      tone,
      percent,
      elapsedHours,
      remainingHours,
      deadlineMs,
    }
  }

  if ((row.status === 'completed' || row.status === 'rejected') && row.handled_at) {
    const handledMs = new Date(row.handled_at).getTime()
    const durationHours = Math.max(0, (handledMs - createdMs) / 36e5)
    const met = handledMs <= deadlineMs
    const percent = Math.min(100, Math.round((durationHours / SLA_HOURS) * 100))
    return {
      state: met ? 'met' : 'missed',
      tone: met ? 'emerald' : 'amber',
      percent,
      durationHours,
      deadlineMs,
    }
  }

  return {
    state: 'cancelled',
    tone: 'slate',
    percent: 0,
    deadlineMs,
  }
}

export function isExportActive(row, now = Date.now()) {
  return Boolean(
    row.kind === 'export'
    && row.status === 'completed'
    && row.export_available_until
    && new Date(row.export_available_until).getTime() > now,
  )
}

export function formatRangeChip(from, to) {
  if (!from && !to) return ''
  const fmt = (value) => (value ? dayjs(value).format('DD/MM/YYYY') : '…')
  return `${fmt(from)} → ${fmt(to)}`
}

export function decisionPresets(action, kind) {
  if (action === 'reject') {
    return [
      m.admin_privacy_preset_reject_1(),
      m.admin_privacy_preset_reject_2(),
      m.admin_privacy_preset_reject_3(),
    ]
  }
  if (kind === 'erasure') {
    return [
      m.admin_privacy_preset_complete_erasure_1(),
      m.admin_privacy_preset_complete_erasure_2(),
    ]
  }
  return [m.admin_privacy_preset_complete_export_1()]
}
