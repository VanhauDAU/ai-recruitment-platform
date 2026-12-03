import { m } from '@/shared/config/i18n'
import { formatElapsed } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'

export const PAGE_SIZE = 20
export const DEFAULT_STATUS = 'pending'
export const SLA_HOURS = 72
export const DUE_SOON_HOURS = 48

// Tên query param trên URL (link cũ và chuông hàng chờ dùng `status`, `sla`).
export const FILTER_KEYS = ['status', 'kind', 'role', 'sla', 'export_active', 'created_from', 'created_to', 'q', 'ordering']

export const STATUS_TONES = {
  pending: 'warning',
  completed: 'success',
  rejected: 'danger',
  cancelled: 'neutral',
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

/** Giá trị URL (từ `useListParams`) → bộ lọc đã chuẩn hóa: thiếu `status` nghĩa là đang chờ. */
export function normalizeFilters(raw) {
  return {
    ...raw,
    status: raw.status || DEFAULT_STATUS,
    exportActive: raw.export_active === 'true',
  }
}

/** Tham số gửi API: `status=all` bỏ lọc trạng thái; thứ tự mặc định do server chọn theo trạng thái. */
export function buildQueryParams(filters, page = 1) {
  return {
    ...(filters.status !== 'all' && { status: filters.status }),
    ...(filters.kind && { kind: filters.kind }),
    ...(filters.role && { role: filters.role }),
    ...(filters.sla && { sla: filters.sla }),
    ...(filters.exportActive && { export_active: 'true' }),
    ...(filters.q && { q: filters.q }),
    ...(filters.created_from && { created_from: filters.created_from }),
    ...(filters.created_to && { created_to: filters.created_to }),
    ...(filters.ordering && { ordering: filters.ordering }),
    page,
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
    || filters.created_from
    || filters.created_to,
  )
}

/**
 * Tiến độ so với hạn nội bộ 72 giờ: `tone` theo design system, `percent` cho thanh tiến độ,
 * `text` là câu ngắn ở bảng và chi tiết ("Còn 5 giờ", "Đúng hạn (2 ngày)").
 */
export function computeSlaState(row, now = Date.now()) {
  const createdMs = new Date(row.created_at).getTime()
  const deadlineMs = row.sla_deadline_at
    ? new Date(row.sla_deadline_at).getTime()
    : createdMs + SLA_HOURS * 36e5
  const percentOf = (hours) => Math.min(100, Math.round((Math.max(0, hours) / SLA_HOURS) * 100))

  if (row.status === 'pending') {
    const elapsedHours = (now - createdMs) / 36e5
    const overdue = now > deadlineMs
    const dueSoon = !overdue && elapsedHours >= DUE_SOON_HOURS
    return {
      state: overdue ? 'overdue' : dueSoon ? 'due_soon' : 'within_sla',
      tone: overdue ? 'danger' : dueSoon ? 'warning' : 'success',
      percent: percentOf(elapsedHours),
      text: overdue
        ? m.admin_privacy_sla_overdue_by({ time: formatElapsed(deadlineMs, now) })
        : m.admin_privacy_sla_remaining({ time: formatElapsed(now, deadlineMs) }),
    }
  }

  if ((row.status === 'completed' || row.status === 'rejected') && row.handled_at) {
    const handledMs = new Date(row.handled_at).getTime()
    const met = handledMs <= deadlineMs
    const time = formatElapsed(createdMs, handledMs)
    return {
      state: met ? 'met' : 'missed',
      tone: met ? 'success' : 'warning',
      percent: percentOf((handledMs - createdMs) / 36e5),
      text: met ? m.admin_privacy_sla_met({ time }) : m.admin_privacy_sla_missed({ time }),
    }
  }

  return { state: 'cancelled', tone: 'neutral', percent: 0, text: '' }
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
  return `${formatDate(from, { fallback: '…' })} → ${formatDate(to, { fallback: '…' })}`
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
