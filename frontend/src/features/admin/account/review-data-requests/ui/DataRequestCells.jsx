import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { Badge, StatusDot } from '@/shared/ui/core'
import { computeSlaState, isExportActive, STATUS_TONES } from '../model/data-request-filters'

const roleLabel = (account) => (account.role === 'employer' ? m.admin_privacy_role_employer() : m.admin_privacy_role_candidate())

export function Subject({ row }) {
  const { account } = row
  return (
    <div className="grid min-w-0 max-w-[16rem] gap-1">
      <span className="truncate font-medium">
        {account.is_deleted ? m.admin_privacy_anonymous_name() : (account.full_name || account.email)}
      </span>
      <span className="truncate text-xs text-fg-muted" title={account.email}>{account.email}</span>
      <div className="flex flex-wrap items-center gap-1">
        <CodeBadge code={row.public_id} />
        <CodeBadge code={account.public_id} />
        <Badge tone="info">{roleLabel(account)}</Badge>
        {account.is_deleted && <Badge>{m.admin_privacy_deleted()}</Badge>}
      </div>
    </div>
  )
}

export function Sla({ row }) {
  const sla = computeSlaState(row)
  return (
    <div className="grid gap-1">
      <span className="tabular-nums">{formatDateTime(row.created_at)}</span>
      {sla.text && (sla.state === 'within_sla'
        ? <span className="text-xs text-fg-muted">{sla.text}</span>
        : <StatusDot tone={sla.tone} className="text-xs">{sla.text}</StatusDot>)}
    </div>
  )
}

export function Status({ row }) {
  const expiredExport = row.kind === 'export' && row.status === 'completed' && row.export_available_until && !isExportActive(row)
  return (
    <div className="grid justify-items-start gap-1">
      <Badge tone={STATUS_TONES[row.status]}>{row.status_label}</Badge>
      {isExportActive(row) && (
        <span className="text-xs text-success">{m.admin_privacy_export_until({ time: formatDateTime(row.export_available_until) })}</span>
      )}
      {expiredExport && <span className="text-xs text-fg-muted">{m.admin_privacy_export_expired()}</span>}
      {row.resolution_note && <span className="line-clamp-2 text-xs text-fg-muted" title={row.resolution_note}>{row.resolution_note}</span>}
    </div>
  )
}

export function Handler({ row }) {
  if (!row.handled_at) {
    return (
      <span className="text-xs text-fg-muted">
        {row.status === 'cancelled' ? m.admin_privacy_user_cancelled_handler() : m.admin_privacy_unassigned()}
      </span>
    )
  }
  return (
    <div className="grid min-w-0 text-xs text-fg-muted">
      <span className="truncate" title={row.handled_by_email}>{row.handled_by_email || '—'}</span>
      <span className="tabular-nums">{formatDateTime(row.handled_at)}</span>
    </div>
  )
}
